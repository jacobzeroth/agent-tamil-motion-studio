/**
 * Pixel-aware type fitting for Tamil + Latin headlines.
 *
 * Canvas text measurement is not available during Remotion's render workers,
 * so we use conservative per-character estimates. Overestimating is safe: the
 * result is a slightly smaller headline, never a clipped glyph.
 */

const TAMIL = /[\u0B80-\u0BFF]/;
const LATIN_UPPER = /[A-Z]/;
const LATIN_LOWER = /[a-z]/;
const DIGIT = /[0-9]/;
const SPACE = /\s/;

export function estimateTextWidth(text: string, size: number): number {
  let width = 0;
  for (const char of text) {
    if (SPACE.test(char)) width += size * 0.3;
    // Noto Sans Tamil has wide, stacked glyphs; 0.53em underestimated badly.
    else if (TAMIL.test(char)) width += size * 0.72;
    else if (LATIN_UPPER.test(char)) width += size * 0.64;
    else if (LATIN_LOWER.test(char)) width += size * 0.55;
    else if (DIGIT.test(char)) width += size * 0.58;
    else width += size * 0.38;
  }
  return width;
}

/** Smallest number of lines (1..maxLines) whose widest line fits. */
function partition(
  words: string[],
  maxWidth: number,
  size: number,
  maxLines: number,
): string[] | null {
  const count = words.length;
  if (!count) return null;

  const widths: number[][] = Array.from({ length: count }, () => new Array(count).fill(0));
  for (let start = 0; start < count; start += 1) {
    let text = words[start];
    widths[start][start] = estimateTextWidth(text, size);
    for (let end = start + 1; end < count; end += 1) {
      text = `${text} ${words[end]}`;
      widths[start][end] = estimateTextWidth(text, size);
    }
  }

  const INF = Number.POSITIVE_INFINITY;
  // dp[lines][end] = raggedness for words[0..end) laid out in `lines` lines.
  const dp: number[][] = Array.from({ length: maxLines + 1 }, () =>
    new Array(count + 1).fill(INF),
  );
  const from: number[][] = Array.from({ length: maxLines + 1 }, () =>
    new Array(count + 1).fill(-1),
  );
  dp[0][0] = 0;

  for (let lines = 1; lines <= maxLines; lines += 1) {
    for (let end = 1; end <= count; end += 1) {
      for (let start = lines - 1; start < end; start += 1) {
        if (dp[lines - 1][start] === INF) continue;
        const width = widths[start][end - 1];
        if (width > maxWidth) continue;
        const ragged = maxWidth - width;
        const cost = dp[lines - 1][start] + ragged * ragged;
        if (cost < dp[lines][end]) {
          dp[lines][end] = cost;
          from[lines][end] = start;
        }
      }
    }
  }

  for (let lines = 1; lines <= maxLines; lines += 1) {
    if (dp[lines][count] === INF) continue;
    const output: string[] = [];
    let end = count;
    for (let line = lines; line >= 1; line -= 1) {
      const start = from[line][end];
      output.unshift(words.slice(start, end).join(" "));
      end = start;
    }
    return output;
  }
  return null;
}

export interface FittedHeadline {
  size: number;
  lines: string[];
}

export function fitHeadline(
  text: string,
  maxWidth: number,
  baseSize: number,
  minSize = 40,
  maxLines = 3,
): FittedHeadline {
  const cleaned = text.replace(/\s+/g, " ").trim();
  const words = cleaned.split(" ").filter(Boolean);
  if (!words.length) return { size: baseSize, lines: [""] };

  for (let size = baseSize; size >= minSize; size -= 2) {
    const lines = partition(words, maxWidth, size, maxLines);
    if (lines) return { size, lines };
  }

  const clipped = truncateToWidth(cleaned, maxWidth * maxLines, minSize);
  const lines = partition(clipped.split(" "), maxWidth, minSize, maxLines) ?? [clipped];
  return { size: minSize, lines };
}

/** Largest font size at which a single line fits, with a safe truncation. */
export function fitSingleLine(
  text: string,
  maxWidth: number,
  baseSize: number,
  minSize = 40,
): { size: number; text: string } {
  const cleaned = text.replace(/\s+/g, " ").trim();
  if (!cleaned) return { size: baseSize, text: "" };
  const baseWidth = estimateTextWidth(cleaned, baseSize);
  if (baseWidth <= maxWidth) return { size: baseSize, text: cleaned };

  const scaled = Math.max(minSize, Math.floor((baseSize * maxWidth) / baseWidth));
  for (let size = scaled; size >= minSize; size -= 2) {
    if (estimateTextWidth(cleaned, size) <= maxWidth) {
      return { size, text: cleaned };
    }
  }
  return { size: minSize, text: truncateToWidth(cleaned, maxWidth, minSize) };
}

export function truncateToWidth(text: string, maxWidth: number, size: number): string {
  if (estimateTextWidth(text, size) <= maxWidth) return text;
  const words = text.split(" ");
  let output = "";
  for (const word of words) {
    const candidate = output ? `${output} ${word}` : word;
    if (estimateTextWidth(`${candidate}…`, size) > maxWidth) break;
    output = candidate;
  }
  if (output) return `${output}…`;
  // A single very long token: cut by grapheme count as a last resort.
  let chars = Array.from(text);
  while (chars.length > 1 && estimateTextWidth(`${chars.join("")}…`, size) > maxWidth) {
    chars = chars.slice(0, -1);
  }
  return `${chars.join("")}…`;
}
