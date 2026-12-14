import type { Timeline, TimelineCue } from "../src/shared/types";

function stamp(seconds: number): string {
  const clamped = Math.max(0, seconds);
  const h = Math.floor(clamped / 3600);
  const m = Math.floor((clamped % 3600) / 60);
  const s = Math.floor(clamped % 60);
  const ms = Math.round((clamped - Math.floor(clamped)) * 1000);
  const pad = (value: number, size = 2) => String(value).padStart(size, "0");
  return `${pad(h)}:${pad(m)}:${pad(s)},${pad(ms, 3)}`;
}

function twoLines(cue: TimelineCue): string[] {
  if (cue.lines && cue.lines.length > 0) return cue.lines.slice(0, 2);
  const words = cue.text.split(/\s+/);
  if (words.length < 2 || cue.text.length <= 42) return [cue.text];
  let best = [cue.text];
  let bestScore = Number.POSITIVE_INFINITY;
  for (let i = 1; i < words.length; i += 1) {
    const a = words.slice(0, i).join(" ");
    const b = words.slice(i).join(" ");
    const score = Math.abs(a.length - b.length) + Math.max(0, a.length - 42) * 4 + Math.max(0, b.length - 42) * 4;
    if (score < bestScore) {
      bestScore = score;
      best = [a, b];
    }
  }
  return best;
}

export function buildSrt(timeline: Timeline): string {
  const cues = [...timeline.cues]
    .filter((cue) => cue.text.trim().length > 0)
    .sort((a, b) => a.globalStart - b.globalStart);

  return cues
    .map((cue, index) => {
      const lines = twoLines(cue);
      return [
        String(index + 1),
        `${stamp(cue.globalStart)} --> ${stamp(cue.globalEnd)}`,
        lines.join("\n"),
        "",
      ].join("\n");
    })
    .join("\n");
}

export function srtFileName(slug: string): string {
  return `${slug}.srt`;
}
