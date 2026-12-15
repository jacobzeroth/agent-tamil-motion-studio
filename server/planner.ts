import type {
  MotionBrief,
  ProjectRecord,
  SceneContent,
  SceneRecord,
  SceneType,
  SubtitleCue,
  TranscriptSegment,
  TranscriptWord,
} from "../src/shared/types";
import type { ProviderId } from "../src/shared/api";
import { complete } from "./llm";

// ---------------------------------------------------------------------------
// Text helpers
// ---------------------------------------------------------------------------

function cleanText(text: string): string {
  const normalized = text
    .replace(/\u200b/g, "")
    .replace(/\s+/g, " ")
    .trim();
  // Collapse Whisper repetition loops ("செய்துக்கும் செய்துக்கும் செய்துக்கும்…")
  // that would otherwise become on-screen text the speaker never said.
  const words = normalized.split(" ").filter(Boolean);
  const output: string[] = [];
  let lastKey = "";
  let run = 0;
  for (const word of words) {
    const key = word.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "").toLowerCase();
    if (key && key === lastKey) {
      run += 1;
    } else {
      lastKey = key;
      run = 1;
    }
    if (run >= 3) continue;
    output.push(word);
  }
  return output.join(" ");
}

/** Split narration into sentences, then long sentences at commas. */
export function clausesOf(text: string): string[] {
  const cleaned = cleanText(text);
  if (!cleaned) return [];
  const sentences = cleaned
    .split(/(?<=[.!?।])\s+|\n+/g)
    .map((part) => part.trim())
    .filter(Boolean);
  const clauses: string[] = [];
  for (const sentence of sentences) {
    if (sentence.length <= 90) {
      clauses.push(sentence);
      continue;
    }
    const commaParts = sentence
      .split(/(?<=,)\s+/g)
      .map((part) => part.trim())
      .filter(Boolean);
    if (commaParts.length > 1) {
      clauses.push(...commaParts);
    } else {
      clauses.push(...splitByWords(sentence, Math.ceil(sentence.length / 70)));
    }
  }
  return clauses.length ? clauses : [cleaned];
}

function splitByWords(text: string, parts: number): string[] {
  const words = cleanText(text).split(" ");
  const count = Math.max(1, Math.min(parts, words.length));
  if (count <= 1) return [text];
  const size = Math.ceil(words.length / count);
  const output: string[] = [];
  for (let i = 0; i < words.length; i += size) {
    output.push(words.slice(i, i + size).join(" "));
  }
  return output;
}

/** Trim on a word boundary without losing Tamil grapheme clusters. */
function shorten(text: string, maxChars: number): string {
  const cleaned = cleanText(text);
  if (cleaned.length <= maxChars) return cleaned;
  const words = cleaned.split(" ");
  let output = "";
  for (const word of words) {
    const candidate = output ? `${output} ${word}` : word;
    if (candidate.length > maxChars) break;
    output = candidate;
  }
  if (!output) return Array.from(cleaned).slice(0, maxChars).join("");
  return `${output}…`;
}

function stripTrailingPunctuation(text: string): string {
  return text.replace(/[\s,.;:!?]+$/g, "") || text.trim();
}

function balancedLines(text: string, maxChars = 40): string[] {
  const cleaned = cleanText(text);
  if (cleaned.length <= maxChars) return [cleaned];
  const words = cleaned.split(" ");
  if (words.length < 2) return [cleaned];
  let best: string[] = [cleaned];
  let bestScore = Number.POSITIVE_INFINITY;
  for (let i = 1; i < words.length; i += 1) {
    const a = words.slice(0, i).join(" ");
    const b = words.slice(i).join(" ");
    const overflow =
      Math.max(0, a.length - maxChars) * 5 + Math.max(0, b.length - maxChars) * 5;
    const score = Math.abs(a.length - b.length) + overflow;
    if (score < bestScore) {
      bestScore = score;
      best = [a, b];
    }
  }
  return best;
}

function isPunctuation(text: string): boolean {
  return /^[\p{P}\p{S}]+$/u.test(text);
}

// ---------------------------------------------------------------------------
// Synthetic timing (script-only projects, missing word timestamps)
// ---------------------------------------------------------------------------

function speechDuration(text: string): number {
  const words = cleanText(text).split(/\s+/).filter(Boolean);
  const tamilChars = Array.from(text).filter((char) => /[\u0B80-\u0BFF]/.test(char)).length;
  const latinWords = words.filter((word) => /[a-zA-Z]/.test(word)).length;
  const tamilWords = words.length - latinWords;
  // Tamil is spoken a little more slowly per whitespace token than English.
  const seconds = tamilWords / 2.25 + latinWords / 2.7 + tamilChars / 90;
  return Math.max(1.4, seconds);
}

function syntheticWords(text: string, start: number, end: number): TranscriptWord[] {
  const tokens = cleanText(text).split(/\s+/).filter(Boolean);
  if (!tokens.length) return [];
  const weights = tokens.map((token) => Math.max(1, Array.from(token).length));
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  let cursor = start;
  const span = Math.max(0.3, end - start);
  return tokens.map((token, index) => {
    const duration = (weights[index] / total) * span;
    const word = {
      text: token,
      start: Math.round(cursor * 1000) / 1000,
      end: Math.round((cursor + duration) * 1000) / 1000,
    };
    cursor += duration;
    return word;
  });
}

function scriptSegments(project: ProjectRecord): TranscriptSegment[] {
  const source = cleanText(
    project.script?.trim() ||
      [project.title, project.topic, project.description].filter(Boolean).join(". "),
  );
  const sentences = clausesOf(source);
  if (!sentences.length) return [];

  const knownDuration = project.voDurationMs > 0 ? project.voDurationMs / 1000 : 0;
  const estimated = sentences.reduce((sum, sentence) => sum + speechDuration(sentence), 0);
  const total = knownDuration || estimated;
  const weights = sentences.map((sentence) => Math.max(8, Array.from(sentence).length));
  const weightTotal = weights.reduce((sum, weight) => sum + weight, 0);

  let cursor = knownDuration ? 0.25 : 0;
  return sentences.map((sentence, index) => {
    const duration = (weights[index] / weightTotal) * Math.max(1, total - cursor * 0.5);
    const start = cursor;
    const end = cursor + duration;
    cursor = end;
    return {
      text: sentence,
      start: Math.round(start * 1000) / 1000,
      end: Math.round(end * 1000) / 1000,
      words: syntheticWords(sentence, start, end),
    };
  });
}

// ---------------------------------------------------------------------------
// Chunking
// ---------------------------------------------------------------------------

interface Chunk {
  text: string;
  start: number;
  end: number;
  words: TranscriptWord[];
  segments: TranscriptSegment[];
}

function splitLongSegment(segment: TranscriptSegment): TranscriptSegment[] {
  if (segment.end - segment.start <= 3.2) return [segment];
  const words = segment.words.filter((word) => word.text.trim().length > 0);
  if (words.length >= 4) {
    const parts: TranscriptSegment[] = [];
    let current: TranscriptWord[] = [];
    let chunkStart = words[0].start;
    for (const word of words) {
      if (current.length && word.end - chunkStart > 2.6) {
        const text = current.map((item) => item.text).join(" ");
        parts.push({
          text,
          start: current[0].start,
          end: current[current.length - 1].end,
          words: current,
        });
        current = [];
        chunkStart = word.start;
      }
      current.push(word);
    }
    if (current.length) {
      parts.push({
        text: current.map((item) => item.text).join(" "),
        start: current[0].start,
        end: current[current.length - 1].end,
        words: current,
      });
    }
    return parts;
  }

  const clauses = clausesOf(segment.text);
  if (clauses.length < 2) return [segment];
  const span = segment.end - segment.start;
  const weights = clauses.map((clause) => Math.max(6, clause.length));
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  let cursor = segment.start;
  return clauses.map((clause, index) => {
    const duration = (weights[index] / total) * span;
    const start = cursor;
    const end = cursor + duration;
    cursor = end;
    return {
      text: clause,
      start: Math.round(start * 1000) / 1000,
      end: Math.round(end * 1000) / 1000,
      words: syntheticWords(clause, start, end),
    };
  });
}

function wordsOf(segment: TranscriptSegment): TranscriptWord[] {
  if (segment.words.length) return segment.words.filter((word) => word.text.trim().length > 0);
  return syntheticWords(segment.text, segment.start, segment.end);
}

function groupDuration(group: TranscriptSegment[]): number {
  if (!group.length) return 0;
  return group[group.length - 1].end - group[0].start;
}

/** Split a group at the segment boundary closest to `target` seconds. */
function splitGroupAt(group: TranscriptSegment[], target: number): [TranscriptSegment[], TranscriptSegment[]] | null {
  if (group.length < 2) return null;
  const start = group[0].start;
  let bestIndex = 1;
  let bestDistance = Number.POSITIVE_INFINITY;
  for (let index = 1; index < group.length; index += 1) {
    const boundary = group[index].start;
    const distance = Math.abs(boundary - start - target);
    if (distance < bestDistance) {
      bestDistance = distance;
      bestIndex = index;
    }
  }
  return [group.slice(0, bestIndex), group.slice(bestIndex)];
}

function chunkSegments(input: TranscriptSegment[], pace: "calm" | "balanced" | "fast" = "balanced"): Chunk[] {
  const segments = input
    .filter((segment) => cleanText(segment.text).length > 0 && segment.end > segment.start)
    .sort((a, b) => a.start - b.start)
    .flatMap(splitLongSegment);
  if (!segments.length) return [];

  // Pace-driven chunking parameters
  let MAX = 2.8;
  let FIRST_MAX = 2.4;
  let MIN = 1.3;
  let PAUSE = 0.45;

  if (pace === "calm") {
    MAX = 4.5;
    FIRST_MAX = 3.8;
    MIN = 2.5;
    PAUSE = 0.6;
  } else if (pace === "fast") {
    MAX = 1.8;
    FIRST_MAX = 1.5;
    MIN = 0.9;
    PAUSE = 0.3;
  }

  const groups: TranscriptSegment[][] = [];
  let current: TranscriptSegment[] = [];

  for (const segment of segments) {
    if (current.length) {
      const currentStart = current[0].start;
      const currentEnd = current[current.length - 1].end;
      const candidateEnd = Math.max(currentEnd, segment.end);
      const candidateDuration = candidateEnd - currentStart;
      const gap = segment.start - currentEnd;
      const first = groups.length === 0;
      const limit = first ? FIRST_MAX : MAX;
      const pauseBreak = gap >= PAUSE && candidateDuration >= 1.6;
      const sentenceBreak = current.length >= 1 && candidateDuration >= 2.0;
      const hardBreak = current.length >= 2 && candidateDuration >= 2.6;
      const shouldBreak =
        candidateDuration > limit || pauseBreak || sentenceBreak || hardBreak;
      if (shouldBreak) {
        groups.push(current);
        current = [];
      }
    }
    current.push(segment);
  }
  if (current.length) groups.push(current);

  // Keep the opener tight: carve excess segments into a following concept.
  if (groups.length && groupDuration(groups[0]) > FIRST_MAX + 1.2) {
    const split = splitGroupAt(groups[0], Math.min(2.0, groupDuration(groups[0]) - 1.2));
    if (split && groupDuration(split[0]) >= 1.2 && groupDuration(split[1]) >= 1.2) {
      groups.splice(0, 1, split[0], split[1]);
    }
  }

  // Keep the outro tight too, promoting the earlier part to a concept scene.
  const lastIndex = groups.length - 1;
  if (lastIndex > 0 && groupDuration(groups[lastIndex]) > 3.4) {
    const split = splitGroupAt(groups[lastIndex], Math.max(1.2, groupDuration(groups[lastIndex]) - 2.2));
    if (split && groupDuration(split[0]) >= 1.2 && groupDuration(split[1]) >= 1.0) {
      groups.splice(lastIndex, 1, split[0], split[1]);
    }
  }

  // Merge scenes that would flash by.
  for (let i = groups.length - 1; i > 0; i -= 1) {
    const previous = groups[i - 1];
    const group = groups[i];
    const duration = groupDuration(group);
    const combined = group[group.length - 1].end - previous[0].start;
    if (duration < MIN && combined <= 3.4) {
      previous.push(...group);
      groups.splice(i, 1);
    }
  }

  return groups.map((group) => {
    const words = group.flatMap(wordsOf).sort((a, b) => a.start - b.start);
    const start = words.length ? Math.min(group[0].start, words[0].start) : group[0].start;
    const end = words.length ? Math.max(group[group.length - 1].end, words[words.length - 1].end) : group[group.length - 1].end;
    return {
      text: cleanText(group.map((segment) => segment.text).join(" ")),
      start,
      end,
      words,
      segments: group,
    };
  });
}

// ---------------------------------------------------------------------------
// Cues
// ---------------------------------------------------------------------------

function buildCues(words: TranscriptWord[], sceneStart: number, sceneEnd: number): SubtitleCue[] {
  const usable = words
    .filter((word) => word.text.trim().length > 0)
    .map((word) => ({
      ...word,
      text: word.text.trim(),
      start: Math.max(sceneStart, word.start),
      end: Math.min(sceneEnd, word.end),
    }))
    .filter((word) => word.end > word.start);

  if (!usable.length) return [];

  const cues: SubtitleCue[] = [];
  let current: TranscriptWord[] = [];
  let cueStart = usable[0].start;

  const flush = () => {
    if (!current.length) return;
    const text = cleanText(current.map((word) => word.text).join(" "));
    if (!text) {
      current = [];
      return;
    }
    const start = Math.max(0, cueStart - sceneStart);
    const end = Math.max(start + 0.35, current[current.length - 1].end - sceneStart);
    cues.push({
      text,
      start: Math.round(start * 1000) / 1000,
      end: Math.round(end * 1000) / 1000,
      lines: balancedLines(text),
      words: current.map((word) => ({
        text: word.text,
        start: Math.round(Math.max(0, word.start - sceneStart) * 1000) / 1000,
        end: Math.round(Math.max(0, word.end - sceneStart) * 1000) / 1000,
      })),
    });
    current = [];
  };

  for (let index = 0; index < usable.length; index += 1) {
    const word = usable[index];
    const candidateText = current.map((item) => item.text).join(" ");
    const candidateLength = candidateText.length + word.text.length + (current.length ? 1 : 0);
    const candidateDuration = word.end - cueStart;
    const gap = current.length ? word.start - current[current.length - 1].end : 0;
    const previous = current[current.length - 1];

    const pauseBreak = current.length > 0 && gap >= 0.72 && candidateDuration >= 1.1;
    const sentenceBreak =
      current.length > 0 &&
      previous !== undefined &&
      /[.!?।]$/.test(previous.text) &&
      candidateDuration >= 0.9;
    const sizeBreak = current.length > 0 && (candidateLength > 44 || candidateDuration > 6.4);

    if (pauseBreak || sentenceBreak || sizeBreak) {
      flush();
      cueStart = word.start;
    }

    if (!current.length) cueStart = word.start;
    current.push(word);

    if (isPunctuation(word.text) && current.length > 1) {
      // Keep punctuation attached to the phrase and cut after it.
      flush();
      if (index + 1 < usable.length) cueStart = usable[index + 1].start;
    }
  }
  flush();

  // Never allow a cue to run past the scene or overlap the next cue.
  return cues.map((cue, index) => {
    const next = cues[index + 1];
    const end = next ? Math.min(cue.end, next.start - 0.02) : cue.end;
    return { ...cue, end: Math.max(cue.start + 0.25, end) };
  });
}

// ---------------------------------------------------------------------------
// Content documents
// ---------------------------------------------------------------------------

const CONCEPT_LABELS = ["KEY IDEA", "EXPLAIN", "TAKEAWAY"];
const CONCEPT_TITLES = [
  "மையக் கருத்து",
  "எப்படி வேலை செய்கிறது?",
  "ஏன் முக்கியம்?",
  "ஒரு உதாரணம்",
  "கூடுதல் விவரங்கள்",
];

function mergeShortPhrases(phrases: string[]): string[] {
  const merged: string[] = [];
  for (const phrase of phrases) {
    const cleaned = cleanText(phrase);
    if (!cleaned) continue;
    const words = cleaned.split(" ").filter(Boolean);
    if (words.length < 3 && merged.length) {
      const previous = merged[merged.length - 1].replace(/,\s*$/, "");
      const current = cleaned.replace(/,\s*$/, "");
      merged[merged.length - 1] = `${previous}, ${current}`;
    } else {
      merged.push(cleaned);
    }
  }
  return merged;
}

/** Sentence-level visual units. Never chops a word, prefers real clauses. */
function ideaUnits(text: string, max = 3): string[] {
  const clauses = clausesOf(text);
  const units: string[] = [];
  for (const clause of clauses) {
    if (clause.length <= 62) {
      units.push(clause);
      continue;
    }
    const commaParts = clause.split(/(?<=,)\s+/).filter(Boolean);
    if (commaParts.length > 1) {
      units.push(...mergeShortPhrases(commaParts));
    } else {
      units.push(...splitByWords(clause, 2));
    }
  }
  const seen = new Set<string>();
  const unique = units.filter((unit) => {
    const key = stripTrailingPunctuation(unit).toLowerCase();
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  return unique.slice(0, max);
}

function pointsFromText(text: string, title?: string): { label: string; tamil: string; detail: string }[] {
  let units = ideaUnits(text, 4);
  if (title) {
    const titleKey = stripTrailingPunctuation(title).toLowerCase();
    const filtered = units.filter(
      (unit) => stripTrailingPunctuation(unit).toLowerCase() !== titleKey,
    );
    if (filtered.length >= 2) units = filtered;
  }
  // A single long thought still gets two readable halves rather than one wall.
  if (units.length < 2) {
    const expanded = splitByWords(text, units.length === 1 ? 2 : 3);
    if (expanded.length >= 2) units = expanded;
  }
  return units
    .map((part, index) => ({
      label: CONCEPT_LABELS[index] ?? `POINT ${index + 1}`,
      tamil: shorten(stripTrailingPunctuation(part), 60),
      detail: "",
    }))
    .filter((point) => point.tamil.length > 0)
    .slice(0, 3);
}

function titleContent(project: ProjectRecord, chunk: Chunk): SceneContent {
  const clauses = clausesOf(chunk.text);
  const title = shorten(stripTrailingPunctuation(clauses[0] ?? chunk.text), 58);
  const rest = clauses.slice(1).join(" ");
  const accentCandidate = stripTrailingPunctuation(project.topic);
  const accent =
    accentCandidate && !title.toLowerCase().includes(accentCandidate.toLowerCase())
      ? shorten(accentCandidate, 20)
      : undefined;
  const subline = rest
    ? shorten(rest, 96)
    : project.description
      ? shorten(project.description, 96)
      : undefined;

  return {
    eyebrow: "01 — INTRO",
    title,
    accent,
    subline,
    badge: "CONTEXT",
    chat: {
      user: shorten(project.topic || project.title, 44),
      assistant: [
        shorten(project.description || clauses[0] || project.title, 52),
        ...(clauses[1] ? [shorten(clauses[1], 52)] : []),
      ].slice(0, 2),
      footer: "AGENT TAMIL",
    },
    stamp: "TAMIL EXPLAINER",
  };
}

type ConceptVariant = NonNullable<SceneContent["variant"]>;

// No /g flag: these are used with .test() (stateful lastIndex) and .split().
const CONTRAST_RE = /ஆனால்|ஆனா|however|whereas|instead|versus|\bvs\.?\b/i;
const CAUSE_RE = /ஏனென்றால்|ஏனெனில்|அதனால்|அதனால்தான்|அதனாலே|because|therefore|so that|leads to|resulting in/i;
const DEFINE_RE = /என்பது|என்றால்|அழைக்கப்பட|means|is called|defined as|definition/i;

function conceptVariant(text: string, motionBrief?: MotionBrief): ConceptVariant {
  if (motionBrief?.variant) return motionBrief.variant;
  if (CONTRAST_RE.test(text)) return "split";
  if (DEFINE_RE.test(text)) return "define";
  if (CAUSE_RE.test(text)) return "flow";
  const words = cleanText(text).split(/\s+/).filter(Boolean);
  // Poster quote only for complete short statements — mid-sentence fragments
  // (common at 2s chunking) must stay cards, or every shot looks identical.
  if (words.length <= 4 && !pickTerm(text) && /[.!?।]$/.test(cleanText(text))) return "quote";
  if (/[!?]$/.test(cleanText(text)) && words.length <= 7) return "quote";
  return "cards";
}

function splitPoints(text: string): { label: string; tamil: string; detail: string }[] {
  const parts = cleanText(text)
    .split(CONTRAST_RE)
    .map((part) => stripTrailingPunctuation(part.trim()))
    .filter(Boolean);
  if (parts.length >= 2) {
    return [
      { label: "ONE SIDE", tamil: shorten(parts[0], 44), detail: "" },
      { label: "OTHER SIDE", tamil: shorten(parts.slice(1).join(" "), 44), detail: "" },
    ];
  }
  return pointsFromText(text).slice(0, 2);
}

function conceptContent(
  project: ProjectRecord,
  chunk: Chunk,
  index: number,
  total: number,
  motionBrief?: MotionBrief,
): SceneContent {
  const clauses = clausesOf(chunk.text);
  const variant = motionBrief?.variant ?? conceptVariant(chunk.text, motionBrief);
  const sectionIndex = Math.max(0, index - 1) % 5;
  const sections = ["THE IDEA", "HOW IT WORKS", "WHY IT MATTERS", "EXAMPLE", "DETAILS"];
  const variantSection: Record<Exclude<ConceptVariant, "cards">, string> = {
    split: "THE DIFFERENCE",
    flow: "CAUSE AND EFFECT",
    quote: "REMEMBER THIS",
    define: "DEFINITION",
  };
  const section =
    variant === "cards" ? sections[sectionIndex] : (variantSection as Record<ConceptVariant, string>)[variant];
  const first = stripTrailingPunctuation(clauses[0] ?? "");
  const title =
    first.length > 0 ? shorten(first, 34) : CONCEPT_TITLES[sectionIndex];
  return {
    eyebrow: `${String(index + 1).padStart(2, "0")} — ${section}`,
    title,
    variant,
    points: variant === "split" ? splitPoints(chunk.text) : pointsFromText(chunk.text, title),
    kicker:
      variant === "split"
        ? "SIDE BY SIDE"
        : variant === "flow"
          ? "CHAIN REACTION"
          : variant === "quote"
            ? "BIG STATEMENT"
            : variant === "define"
              ? "WHAT IT MEANS"
              : "CONCEPT BREAKDOWN",
    stamp: total > 3 ? `PART ${index + 1} OF ${total - 1}` : "ONE IDEA AT A TIME",
  };
}

// ---------------------------------------------------------------------------
// Shot classifier — varied templates so each idea gets its own visual form
// ---------------------------------------------------------------------------

const SEQUENCE_RE =
  /\b(first|second|third|fourth|finally|then|next|after\s+that|step\s*\d)\b|முதலில்|அடுத்து|பிறகு|பின்னர்|கடைசியில்|முதலாவது|இரண்டாவது/gi;

const TERM_STOPWORDS = new Set([
  "the", "and", "for", "are", "was", "will", "this", "that", "with", "from",
  "when", "what", "how", "why", "then", "than", "into", "over", "under",
  "about", "because", "without", "within", "between", "through",
]);

/** Most prominent English/technical term in a chunk, or null. */
function pickTerm(text: string): string | null {
  const tokens = cleanText(text)
    .split(/\s+/)
    .map((token) => token.replace(/^["'(]+|["').,;:!?]+$/g, ""))
    .filter(Boolean);

  const capitalized = tokens.find(
    (token) => /^[A-Z][A-Za-z]{2,}$/.test(token) && !TERM_STOPWORDS.has(token.toLowerCase()),
  );
  if (capitalized) return capitalized;

  const frequency = new Map<string, number>();
  for (const token of tokens) {
    const key = token.toLowerCase();
    if (/^[a-z][a-z-]{4,}$/.test(key) && !TERM_STOPWORDS.has(key)) {
      frequency.set(key, (frequency.get(key) ?? 0) + 1);
    }
  }
  let best: string | null = null;
  let bestCount = 0;
  for (const [word, count] of frequency) {
    if (count > bestCount || (count === bestCount && best && word.length > best.length)) {
      best = word;
      bestCount = count;
    }
  }
  if (best && bestCount >= 2) return best;

  const longest = tokens
    .filter((token) => /^[A-Za-z][A-Za-z-]{4,}$/.test(token) && !TERM_STOPWORDS.has(token.toLowerCase()))
    .sort((a, b) => b.length - a.length)[0];
  return longest ?? null;
}

type MiddleSceneType = "concept" | "keyword" | "stat" | "steps";

function classifyChunk(chunk: Chunk): MiddleSceneType {
  const text = chunk.text;
  const words = text.split(/\s+/).filter(Boolean);
  const duration = chunk.end - chunk.start;

  const numbers = [...text.matchAll(/\d[\d,]*\.?\d*/g)];
  const hasUnit =
    /%|₹|\$|\brs\.?|lakh|crore|million|billion|percent|times\b/i.test(text);
  if (numbers.length && (hasUnit || words.length <= 12)) return "stat";

  const sequenceCount = [...text.matchAll(SEQUENCE_RE)].length;
  const commaItems = text
    .split(",")
    .map((part) => part.trim())
    .filter((part) => part.length >= 2 && part.length <= 44);
  if (sequenceCount >= 2 || commaItems.length >= 3) {
    return "steps";
  }

  // Meaning-driven layouts outrank keyword spotlight: a contrast or cause
  // sentence should render as split/flow even if it contains a strong term.
  if (CONTRAST_RE.test(text) || DEFINE_RE.test(text) || CAUSE_RE.test(text)) {
    return "concept";
  }

  const term = pickTerm(text);
  if (term && words.length <= 12) return "keyword";
  if (term && duration <= 3.4 && words.length <= 14) return "keyword";

  return "concept";
}

function keywordContent(chunk: Chunk, index: number, total: number): SceneContent {
  const clauses = clausesOf(chunk.text);
  const term = pickTerm(chunk.text) ?? shorten(stripTrailingPunctuation(clauses[0] ?? chunk.text), 28);
  const first = stripTrailingPunctuation(clauses[0] ?? "");
  const points = pointsFromText(chunk.text, term);
  const glossPoint = points.find(
    (point) => point.tamil.trim().toLowerCase() !== term.trim().toLowerCase(),
  );
  const gloss =
    first.length > term.length + 4
      ? shorten(first, 96)
      : glossPoint
        ? shorten(glossPoint.tamil, 96)
        : undefined;
  return {
    eyebrow: `${String(index + 1).padStart(2, "0")} — KEYWORD`,
    title: term,
    term,
    gloss,
    examples: clauses
      .slice(1)
      .map((clause) => shorten(stripTrailingPunctuation(clause), 42))
      .slice(0, 2),
    points,
    kicker: "WORD SPOTLIGHT",
    stamp: total > 3 ? `PART ${index + 1} OF ${total - 1}` : "ONE WORD AT A TIME",
  };
}

interface NumberMatch {
  raw: string;
  value: number;
  display: string;
  index: number;
}

function numberMatches(text: string): NumberMatch[] {
  const matches: NumberMatch[] = [];
  const re = /(\d[\d,]*\.?\d*)\s*(%|₹|\$|crore|lakh|million|billion|rs\.?)?/gi;
  for (const match of text.matchAll(re)) {
    const raw = match[1];
    const value = Number(raw.replace(/,/g, ""));
    if (!Number.isFinite(value)) continue;
    const unit = (match[2] ?? "").trim();
    matches.push({
      raw,
      value,
      display: unit ? `${raw} ${unit}`.trim() : raw,
      index: match.index ?? 0,
    });
  }
  return matches;
}

function statContent(chunk: Chunk, index: number, total: number): SceneContent {
  const clauses = clausesOf(chunk.text);
  const matches = numberMatches(chunk.text);
  const chosen = matches.find((m) => m.display.length > m.raw.length) ?? matches[0];
  const display = chosen?.display ?? "0";
  const clauseWithNumber =
    clauses.find((clause) => /\d/.test(clause)) ?? clauses[0] ?? chunk.text;
  const bars = matches.slice(0, 3).map((match, i) => {
    const before = cleanText(chunk.text.slice(0, match.index))
      .split(/\s+/)
      .filter(Boolean)
      .slice(-2)
      .join(" ");
    return {
      label: before ? shorten(before, 20).toUpperCase() : `VALUE ${i + 1}`,
      value: match.value,
      display: match.display,
    };
  });
  const statTitle = shorten(stripTrailingPunctuation(clauseWithNumber), 46);
  return {
    eyebrow: `${String(index + 1).padStart(2, "0")} — BY THE NUMBERS`,
    title: /[^\d\s]/.test(statTitle) ? statTitle : shorten(chunk.text, 46),
    big: [display],
    bars,
    subline: clauses.length > 1 ? shorten(clauses.slice(1).join(" "), 96) : undefined,
    points: pointsFromText(chunk.text),
    kicker: "THE NUMBER TO REMEMBER",
    stamp: total > 3 ? `PART ${index + 1} OF ${total - 1}` : "ONE NUMBER AT A TIME",
  };
}

function stepsContent(chunk: Chunk, index: number, total: number): SceneContent {
  let items = clausesOf(chunk.text);
  if (items.length === 1) {
    const commaParts = items[0]
      .split(/(?<=,)\s+/)
      .map((part) => part.trim())
      .filter(Boolean);
    if (commaParts.length > 1) items = mergeShortPhrases(commaParts);
  }
  if (items.length < 2) {
    const expanded = splitByWords(chunk.text, 3);
    if (expanded.length >= 2) items = expanded;
  }
  const cleanStep = (text: string) =>
    stripTrailingPunctuation(text)
      .replace(/^(first|second|third|fourth|finally|then|next|after that|step\s*\d)\s*,?\s*/i, "")
      .replace(/^(முதலில்|அடுத்து|பிறகு|பின்னர்|கடைசியில்|முதலாவது|இரண்டாவது)\s*,?\s*/u, "")
      .trim();
  const steps = items
    .map(cleanStep)
    .filter((item) => item.length > 0)
    .slice(0, 4)
    .map((item, i) => ({
      label: `STEP ${i + 1}`,
      tamil: shorten(item, 56),
    }));
  const first = stripTrailingPunctuation(items[0] ?? "");
  return {
    eyebrow: `${String(index + 1).padStart(2, "0")} — PROCESS`,
    title:
      first.length > 0 && first.length <= 34 ? first : "எப்படி வேலை செய்கிறது?",
    steps,
    points: steps.map((step) => ({ label: step.label, tamil: step.tamil, detail: "" })),
    kicker: "STEP BY STEP",
    stamp: total > 3 ? `PART ${index + 1} OF ${total - 1}` : "ONE STEP AT A TIME",
  };
}

function outroContent(project: ProjectRecord, chunk: Chunk): SceneContent {
  const clauses = clausesOf(chunk.text);
  const title = shorten(stripTrailingPunctuation(clauses[0] ?? chunk.text), 34);
  const accent = shorten(
    stripTrailingPunctuation(clauses[1] ?? project.topic ?? "நன்றி!"),
    34,
  );
  return {
    eyebrow: "OUTRO",
    title,
    accent,
    tagline: shorten(project.topic || project.title, 72),
    chips: ["LEARN", "TRY", "REPEAT"],
    brand: "AGENT TAMIL",
    next: `NEXT — ${shorten(project.topic || "MORE TAMIL EXPLAINERS", 42).toUpperCase()}`,
  };
}

// ---------------------------------------------------------------------------
// Windows + assembly
// ---------------------------------------------------------------------------

interface Window {
  startMs: number;
  endMs: number;
}

function computeWindows(chunks: Chunk[], durationSec: number): Window[] {
  return chunks.map((chunk, index) => {
    const previous = chunks[index - 1];
    const next = chunks[index + 1];
    const startSec =
      index === 0 ? 0 : Math.max(0, (previous.end + chunk.start) / 2);
    const endSec =
      index === chunks.length - 1
        ? durationSec
        : Math.max(startSec + 0.4, (chunk.end + next.start) / 2);
    return {
      startMs: Math.round(startSec * 1000),
      endMs: Math.round(Math.min(durationSec, endSec) * 1000),
    };
  });
}

function normalizeWindows(scenes: SceneRecord[], durationMs: number): SceneRecord[] {
  const ordered = [...scenes].sort(
    (a, b) => (a.startMs ?? 0) - (b.startMs ?? 0),
  );
  if (!ordered.length) return ordered;

  ordered[0].startMs = 0;
  for (let index = 1; index < ordered.length; index += 1) {
    const previous = ordered[index - 1];
    const scene = ordered[index];
    const previousEnd = previous.endMs ?? previous.startMs ?? 0;
    const start = scene.startMs ?? 0;
    if (start < previousEnd) {
      const shift = (previousEnd - start) / 1000;
      scene.startMs = previousEnd;
      scene.cues = scene.cues.map((cue) => ({
        ...cue,
        start: Math.max(0, Math.round((cue.start - shift) * 1000) / 1000),
        end: Math.max(0.25, Math.round((cue.end - shift) * 1000) / 1000),
        words: cue.words.map((word) => ({
          ...word,
          start: Math.max(0, Math.round((word.start - shift) * 1000) / 1000),
          end: Math.max(0.2, Math.round((word.end - shift) * 1000) / 1000),
        })),
      }));
    } else if (start > previousEnd) {
      previous.endMs = start;
    }
  }

  const last = ordered[ordered.length - 1];
  if ((last.endMs ?? 0) < durationMs) last.endMs = durationMs;
  if ((last.endMs ?? 0) <= (last.startMs ?? 0)) {
    last.endMs = (last.startMs ?? 0) + 1200;
  }

  return ordered.map((scene, index) => {
    const start = scene.startMs ?? 0;
    const end = Math.max(start + 400, scene.endMs ?? start + 400);
    return {
      ...scene,
      index,
      startMs: start,
      endMs: end,
      audioDurationMs: end - start,
      gapAfterMs: 0,
    };
  });
}

interface LlmSceneCopy {
  index: number;
  title?: string;
  accent?: string;
  accentPrefix?: string;
  subline?: string;
  tagline?: string;
  term?: string;
  gloss?: string;
  points?: { label: string; tamil: string; detail?: string }[];
}

function parseLlmCopy(raw: string): LlmSceneCopy[] {
  const startArray = raw.indexOf("[");
  const startObject = raw.indexOf("{");
  let jsonText = raw;
  if (startObject >= 0) {
    const end = raw.lastIndexOf("}");
    if (end > startObject) jsonText = raw.slice(startObject, end + 1);
  } else if (startArray >= 0) {
    const end = raw.lastIndexOf("]");
    if (end > startArray) jsonText = raw.slice(startArray, end + 1);
  }
  const parsed = JSON.parse(jsonText) as unknown;
  let scenes: unknown = parsed;
  if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
    const record = parsed as Record<string, unknown>;
    scenes = record.scenes ?? record.storyboard ?? record.data ?? [];
  }
  if (!Array.isArray(scenes)) return [];

  return scenes
    .map((item, fallbackIndex): LlmSceneCopy | null => {
      if (!item || typeof item !== "object") return null;
      const record = item as Record<string, unknown>;
      const index = Number(record.index ?? fallbackIndex);
      if (!Number.isFinite(index)) return null;
      const points = Array.isArray(record.points)
        ? record.points
            .map((point): { label: string; tamil: string; detail: string } | null => {
              if (!point || typeof point !== "object") return null;
              const entry = point as Record<string, unknown>;
              const tamil = typeof entry.tamil === "string" ? cleanText(entry.tamil) : "";
              if (!tamil) return null;
              return {
                label: typeof entry.label === "string" ? cleanText(entry.label).slice(0, 24) : "KEY IDEA",
                tamil: shorten(tamil, 64),
                detail: typeof entry.detail === "string" ? cleanText(entry.detail).slice(0, 70) : "",
              };
            })
            .filter((point): point is { label: string; tamil: string; detail: string } => Boolean(point))
            .slice(0, 3)
        : undefined;
      return {
        index,
        title: typeof record.title === "string" ? shorten(record.title, 70) : undefined,
        accent: typeof record.accent === "string" ? shorten(record.accent, 28) : undefined,
        accentPrefix:
          typeof record.accentPrefix === "string" ? shorten(record.accentPrefix, 24) : undefined,
        subline: typeof record.subline === "string" ? shorten(record.subline, 110) : undefined,
        tagline: typeof record.tagline === "string" ? shorten(record.tagline, 90) : undefined,
        term: typeof record.term === "string" ? shorten(record.term, 40) : undefined,
        gloss: typeof record.gloss === "string" ? shorten(record.gloss, 110) : undefined,
        points,
      };
    })
    .filter((item): item is LlmSceneCopy => item !== null);
}

function mergeLlmCopy(scenes: SceneRecord[], copies: LlmSceneCopy[]): void {
  const byIndex = new Map(copies.map((copy) => [copy.index, copy]));
  scenes.forEach((scene, index) => {
    const copy = byIndex.get(index) ?? byIndex.get(index + 1);
    if (!copy) return;
    if (scene.type === "title" || scene.type === "outro") {
      if (copy.title) scene.content.title = copy.title;
      if (copy.accent) scene.content.accent = copy.accent;
      if (copy.accentPrefix) scene.content.accentPrefix = copy.accentPrefix;
      if (copy.subline) scene.content.subline = copy.subline;
      if (copy.tagline) scene.content.tagline = copy.tagline;
    } else {
      if (copy.title) scene.content.title = copy.title;
      if (copy.subline) scene.content.subline = copy.subline;
      if (copy.points?.length) scene.content.points = copy.points;
      if (copy.term) scene.content.term = copy.term;
      if (copy.gloss) scene.content.gloss = copy.gloss;
    }
  });
}

// ---------------------------------------------------------------------------
// Public planner
// ---------------------------------------------------------------------------

export interface PlanOptions {
  segments?: TranscriptSegment[];
  provider?: Exclude<ProviderId, "auto"> | null;
  lockedScenes?: SceneRecord[];
  onProgress?: (progress: number, message: string) => void;
  useLlm?: boolean;
  /** Motion brief from the project (optional). */
  motionBrief?: MotionBrief;
}

export interface PlanResult {
  scenes: SceneRecord[];
  planner: string;
  warnings: string[];
}

export async function planStoryboard(
  project: ProjectRecord,
  options: PlanOptions = {},
): Promise<PlanResult> {
  const motionBrief = options.motionBrief ?? project.motionBrief;
  const warnings: string[] = [];
  options.onProgress?.(72, "Building storyboard structure");

  let segments = options.segments ?? project.transcriptSegments ?? [];
  if (!segments.length && project.transcript.length) {
    // Old projects stored only a flat word list; rebuild one segment.
    const words = [...project.transcript].sort((a, b) => a.start - b.start);
    if (words.length) {
      segments = [
        {
          text: words.map((word) => word.text).join(" "),
          start: words[0].start,
          end: words[words.length - 1].end,
          words,
        },
      ];
    }
  }
  if (!segments.length) {
    segments = scriptSegments(project);
    if (!segments.length) {
      segments = [
        {
          text: `${project.title}. ${project.topic}`.trim(),
          start: 0,
          end: 8,
          words: syntheticWords(`${project.title}. ${project.topic}`, 0, 8),
        },
      ];
    }
    warnings.push("No transcript found — scene timing was estimated from the script.");
  }

  const pace = motionBrief?.pace ?? "balanced";
  const chunks = chunkSegments(segments, pace);
  if (!chunks.length) throw new Error("Narration is empty; nothing to plan.");

  const transcriptEnd = chunks[chunks.length - 1].end;
  const durationSec = Math.max(
    project.voDurationMs > 0 ? project.voDurationMs / 1000 : 0,
    transcriptEnd + 0.35,
    4,
  );
  const durationMs = Math.round(durationSec * 1000);
  const windows = computeWindows(chunks, durationSec);
  const total = chunks.length;

  options.onProgress?.(80, `Laying out ${total} scenes`);

  let scenes: SceneRecord[] = chunks.map((chunk, index) => {
    const isFirst = index === 0;
    const isLast = total > 1 && index === total - 1;
    const type: SceneType = isFirst
      ? "title"
      : isLast
        ? "outro"
        : classifyChunk(chunk);
    const content =
      type === "title"
        ? titleContent(project, chunk)
        : type === "outro"
          ? outroContent(project, chunk)
          : type === "keyword"
            ? keywordContent(chunk, index, total)
            : type === "stat"
              ? statContent(chunk, index, total)
              : type === "steps"
                ? stepsContent(chunk, index, total)
                : conceptContent(project, chunk, index, total, motionBrief);
    const window = windows[index];
    const startSec = window.startMs / 1000;
    const endSec = window.endMs / 1000;
    const cueWords = chunk.words.length
      ? chunk.words
      : syntheticWords(chunk.text, chunk.start, chunk.end);
    const cues = buildCues(cueWords, startSec, endSec);
    const slug = type === "title" ? "intro" : type === "outro" ? "outro" : `s${String(index + 1).padStart(2, "0")}`;

    return {
      id: `sc_${project.id}_${String(index + 1).padStart(2, "0")}_${slug}`.replace(/[^a-zA-Z0-9_-]/g, "_"),
      projectId: project.id,
      index,
      slug,
      type,
      section: type === "title" ? "INTRO" : type === "outro" ? "OUTRO" : `PART ${String(index).padStart(2, "0")}`,
      preset:
        type === "title"
          ? "cameraPush"
          : type === "outro"
            ? "cameraPull"
            : type === "steps"
              ? "stagger"
              : type === "keyword" || type === "stat"
                ? "scaleReveal"
                : "slideUp",
      background: "grid",
      narration: chunk.text,
      content: { ...content, motionBrief },
      cues,
      startMs: window.startMs,
      endMs: window.endMs,
      audioSegment: null,
      audioDurationMs: window.endMs - window.startMs,
      gapAfterMs: 0,
      locked: false,
    };
  });

  // Optional LLM copy pass. Timing never leaves the deterministic planner.
  let planner = "heuristic";
  if (options.useLlm !== false && options.provider && options.provider !== "mock") {
    try {
      options.onProgress?.(86, "Writing on-screen copy");
      const sceneList = scenes.map((scene, index) => ({
        index,
        role: scene.type,
        narration: scene.narration,
      }));
      const system = [
        "You are the storyboard writer for AGENT TAMIL, a Tamil tech education channel.",
        "Write concise on-screen copy in Tamil-English code-switching.",
        "Keep English technical terms (AI, Agent, API, prompt, model, tool) in English, even inside Tamil sentences.",
        "Never translate technical terms into Sanskritized Tamil. Keep the meaning faithful to the narration.",
        "Visual copy is not a transcript: do not repeat whole sentences verbatim if a shorter phrase is stronger.",
        "Return only JSON, no markdown.",
      ].join(" ");
      const user = JSON.stringify({
        task: "Improve on-screen copy for these scenes. Keep the same scene count and order.",
        output: {
          scenes: [
            {
              index: 0,
              title: "short headline (max 58 chars)",
              accent: "one highlighted phrase (max 20 chars)",
              subline: "supporting Tamil line (max 96 chars)",
              points: [{ label: "UPPERCASE ENGLISH LABEL", tamil: "Tamil phrase (max 56 chars)", detail: "optional tiny English note" }],
              tagline: "outro only",
            },
          ],
        },
        rules: [
          "Use title/subline for intro and concept scenes.",
          "Use exactly 3 points for concept scenes, each a real idea from the narration.",
          "Use title/accent/tagline for the outro.",
          "Do not invent facts that are not in the narration.",
        ],
        project: { title: project.title, topic: project.topic, description: project.description },
        scenes: sceneList,
      });
      const raw = await complete(options.provider, system, user, {
        maxTokens: 2600,
        temperature: 0.45,
      });
      const copies = parseLlmCopy(raw);
      if (copies.length) {
        mergeLlmCopy(scenes, copies);
        planner = `heuristic+${options.provider}`;
      } else {
        warnings.push("The language model returned no usable scene copy; kept the local copy.");
      }
    } catch (error) {
      warnings.push(
        `Language model copy was skipped: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  // Preserve explicitly locked scenes from the previous storyboard.
  const locked = (options.lockedScenes ?? []).filter(
    (scene) => scene.locked && scene.startMs !== null && scene.endMs !== null,
  );
  if (locked.length) {
    const lockedIds = new Set(locked.map((scene) => scene.id));
    const kept = locked.map((scene) => ({ ...scene }));
    const remaining = scenes.filter((scene) => {
      if (lockedIds.has(scene.id)) return false;
      const start = scene.startMs ?? 0;
      const end = scene.endMs ?? start;
      return !kept.some(
        (lock) => end > (lock.startMs ?? 0) + 150 && start < (lock.endMs ?? 0) - 150,
      );
    });
    scenes = normalizeWindows([...remaining, ...kept], durationMs);
    warnings.push(`Kept ${kept.length} locked scene${kept.length === 1 ? "" : "s"}.`);
  } else {
    scenes = normalizeWindows(scenes, durationMs);
  }

  options.onProgress?.(94, "Storyboard ready");
  return { scenes, planner, warnings };
}

export { balancedLines, shorten };
