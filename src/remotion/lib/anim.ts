import { Easing, interpolate, spring } from "remotion";

export const clamp = (value: number, min = 0, max = 1) =>
  Math.min(max, Math.max(min, value));

export const easeOut = (t: number) => 1 - Math.pow(1 - clamp(t), 3);

export function springIn(
  frame: number,
  fps: number,
  delaySec = 0,
  config: { damping?: number; stiffness?: number; mass?: number } = {},
): number {
  return spring({
    frame: frame - Math.round(delaySec * fps),
    fps,
    config: {
      damping: 200,
      stiffness: 110,
      mass: 0.8,
      ...config,
    },
    durationInFrames: undefined,
  });
}

export function riseIn(
  frame: number,
  fps: number,
  delaySec = 0,
  durationSec = 0.45,
): number {
  return interpolate(
    frame - delaySec * fps,
    [0, durationSec * fps],
    [0, 1],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.bezier(0.16, 1, 0.3, 1),
    },
  );
}

export function fadeIn(frame: number, fps: number, delaySec = 0, durationSec = 0.4) {
  return riseIn(frame, fps, delaySec, durationSec);
}

/** Shared entrance description for cards, nodes and panels. */
export function enter(
  frame: number,
  fps: number,
  delaySec = 0,
  distance = 28,
  preset: "fade" | "up" | "scale" | "blur" = "up",
) {
  const p = riseIn(frame, fps, delaySec, 0.55);
  const s = springIn(frame, fps, delaySec, { damping: 22, stiffness: 120 });
  const scale = preset === "scale" ? interpolate(s, [0, 1], [0.94, 1]) : 1;
  const blur = preset === "blur" ? (1 - p) * 10 : 0;
  return {
    opacity: p,
    transform: `translateY(${(1 - p) * (preset === "up" ? distance : 0)}px) scale(${scale})`,
    filter: blur > 0.1 ? `blur(${blur}px)` : undefined,
  };
}

export function typewriter(text: string, frame: number, fps: number, startSec: number, cps = 38) {
  const elapsed = frame / fps - startSec;
  const count = Math.max(0, Math.floor(elapsed * cps));
  return {
    value: text.slice(0, Math.min(text.length, count)),
    done: count >= text.length,
  };
}

export function draw(frame: number, fps: number, startSec: number, durationSec: number) {
  return interpolate(frame / fps, [startSec, startSec + durationSec], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.65, 0, 0.35, 1),
  });
}

export function activeIndex(cues: { start: number; end: number }[], seconds: number) {
  let index = -1;
  cues.forEach((cue, i) => {
    if (seconds >= cue.start - 0.02) index = i;
  });
  return index;
}

export function findCue(
  cues: { text: string; start: number }[],
  pattern: RegExp,
): { text: string; start: number } | null {
  return cues.find((cue) => pattern.test(cue.text)) ?? null;
}

export function nn(value: number, length = 2) {
  return String(value).padStart(length, "0");
}

export function timecode(seconds: number, fps: number) {
  const total = Math.max(0, seconds);
  const m = Math.floor(total / 60);
  const s = Math.floor(total % 60);
  const f = Math.floor((total % 1) * fps);
  return `${nn(m)}:${nn(s)}:${nn(f)}`;
}
