import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import type { TimelineCue } from "../../shared/types";
import { COLORS, FONT, withAlpha } from "../theme";

const KEYWORDS =
  /^(ai|agent|agents|model|models|tool|tools|loop|observe|think|act|repeat|browser|code|files|inbox|approval|book|booked|memory|guardrails?|\d[\d,]*\.?\d*%?).?[,;:!?]?$/i;

interface TimedWord {
  start: number;
  end: number;
}

/**
 * Karaoke subtitles: each word lights up in the accent colour while it is
 * being spoken (word timestamps come from Whisper), then settles to full
 * ink. Words not yet spoken stay dimmed, so the eye always knows where the
 * voice is. Falls back to static keyword tinting when timings are missing.
 */
export function Subtitles({
  cues,
  enabled = true,
}: {
  cues: TimelineCue[];
  enabled?: boolean;
}) {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  if (!enabled) return null;
  const seconds = frame / fps;
  const active = cues.find(
    (cue) => seconds >= cue.globalStart - 0.06 && seconds <= cue.globalEnd + 0.12,
  );
  if (!active) return null;

  const portrait = height > width;
  const inP = interpolate(seconds, [active.globalStart - 0.06, active.globalStart + 0.16], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const outP = interpolate(seconds, [active.globalEnd - 0.05, active.globalEnd + 0.12], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const opacity = Math.min(inP, outP);
  const size = portrait ? 43 : 38;

  const wordTimes: TimedWord[] = active.words.map((word) => ({
    start: active.globalStart + (word.start - active.start),
    end: active.globalStart + (word.end - active.start),
  }));
  const hasTimes = wordTimes.length > 0;
  let wordCursor = 0;

  const renderLine = (line: string) => {
    const tokens = line.split(" ").filter((token) => token.length > 0);
    return tokens.map((token, i) => {
      const timing = hasTimes ? wordTimes[Math.min(wordCursor, wordTimes.length - 1)] : undefined;
      wordCursor += 1;
      const marginRight = i < tokens.length - 1 ? "0.28em" : 0;

      if (!timing) {
        const keyword = KEYWORDS.test(token);
        return (
          <span
            key={`${token}-${i}`}
            style={{ color: keyword ? COLORS.accent2 : undefined, marginRight }}
          >
            {token}
          </span>
        );
      }

      const isActive = seconds >= timing.start - 0.02 && seconds < timing.end;
      const isDone = seconds >= timing.end;
      const keyword = KEYWORDS.test(token);
      return (
        <span
          key={`${token}-${i}`}
          style={{
            display: "inline-block",
            marginRight,
            color: isActive
              ? COLORS.accent2
              : isDone
                ? keyword
                  ? COLORS.accent2
                  : COLORS.ink
                : withAlpha(COLORS.ink, 0.52),
            fontWeight: isActive ? 680 : isDone && keyword ? 620 : 500,
            transform: isActive ? "scale(1.07) translateY(-1px)" : "scale(1)",
            textShadow: isActive ? `0 0 18px ${withAlpha(COLORS.accent, 0.55)}` : undefined,
            transition: "none",
          }}
        >
          {token}
        </span>
      );
    });
  };

  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: portrait ? 246 : 112,
          display: "flex",
          justifyContent: "center",
          padding: "0 8%",
        }}
      >
        <div
          style={{
            maxWidth: portrait ? 900 : 1480,
            textAlign: "center",
            opacity,
            transform: `translateY(${(1 - inP) * 10}px)`,
          }}
        >
          <div
            style={{
              fontFamily: FONT.sans,
              fontSize: size,
              fontWeight: 500,
              lineHeight: 1.42,
              letterSpacing: "-0.015em",
              color: COLORS.ink,
              textShadow: "0 2px 22px rgba(0,0,0,0.92), 0 0 2px rgba(0,0,0,0.9)",
            }}
          >
            {active.lines.map((line, i) => (
              <div key={i}>{renderLine(line)}</div>
            ))}
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
}
