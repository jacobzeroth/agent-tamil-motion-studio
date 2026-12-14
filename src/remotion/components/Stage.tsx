import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import type { Timeline } from "../../shared/types";
import { COLORS, FONT , withAlpha } from "../theme";
import { nn, timecode } from "../lib/anim";

const GRAIN =
  "url(\"data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg xmlns='http://www.w3.org/2000/svg' width='220' height='220'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.82' numOctaves='3' stitchTiles='stitch'/><feColorMatrix type='saturate' values='0'/></filter><rect width='100%' height='100%' filter='url(#n)' opacity='0.55'/></svg>`,
  ) +
  "\")";

export function BrandMark({ size = 30, color = COLORS.accent }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none">
      <rect x="1" y="1" width="30" height="30" rx="8" stroke={COLORS.line} />
      <path d="M9 23 16 9l7 14" stroke={color} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M11.5 18.5h9" stroke={COLORS.ink} strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

const tick = (x: number, y: number, flip = false): React.CSSProperties => ({
  position: "absolute",
  left: x,
  top: y,
  width: 14,
  height: 14,
  borderLeft: flip ? undefined : `1px solid ${COLORS.line}`,
  borderTop: flip ? undefined : `1px solid ${COLORS.line}`,
  borderRight: flip ? `1px solid ${COLORS.line}` : undefined,
  borderBottom: flip ? `1px solid ${COLORS.line}` : undefined,
  opacity: 0.6,
});

export function Stage({ timeline }: { timeline: Timeline }) {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const seconds = frame / fps;
  let sceneIndex = 0;
  timeline.scenes.forEach((candidate, i) => {
    if (seconds >= candidate.startSec) sceneIndex = i;
  });
  const scene = timeline.scenes[sceneIndex];
  const local = Math.max(0, seconds - (scene?.startSec ?? 0));
  const chromeOpacity = Math.min(1, local / 0.22);
  const progress = Math.min(1, seconds / timeline.durationSec);

  return (
    <AbsoluteFill style={{ background: COLORS.bg, overflow: "hidden" }}>
      {/* base atmosphere */}
      <AbsoluteFill
        style={{
          background:
            `radial-gradient(1100px 760px at 82% -8%, ${withAlpha(COLORS.accent, 0.075)}, transparent 62%), radial-gradient(900px 700px at -10% 108%, ${withAlpha(COLORS.accent2, 0.045)}, transparent 60%), linear-gradient(180deg, ${COLORS.panel} 0%, ${COLORS.bg} 54%, ${COLORS.bg} 100%)`,
        }}
      />
      {/* measured grid — drifts a hair, kept deterministic */}
      <AbsoluteFill
        style={{
          backgroundImage: `linear-gradient(${COLORS.line}22 1px, transparent 1px), linear-gradient(90deg, ${COLORS.line}22 1px, transparent 1px)`,
          backgroundSize: "96px 96px",
          backgroundPosition: `${(frame * 0.08) % 96}px ${(frame * 0.05) % 96}px`,
          maskImage: "radial-gradient(ellipse at 50% 42%, black 25%, transparent 78%)",
          WebkitMaskImage: "radial-gradient(ellipse at 50% 42%, black 25%, transparent 78%)",
          opacity: 0.42,
        }}
      />
      {/* vignette */}
      <AbsoluteFill
        style={{
          background:
            "radial-gradient(ellipse at 50% 46%, transparent 38%, rgba(5,8,7,0.55) 100%)",
        }}
      />
      {/* grain */}
      <AbsoluteFill
        style={{
          backgroundImage: GRAIN,
          backgroundSize: "220px 220px",
          opacity: 0.055,
          mixBlendMode: "overlay",
          pointerEvents: "none",
        }}
      />

      {/* corner ticks */}
      <div style={tick(42, 42)} />
      <div style={tick(width - 56, 42, true)} />
      <div style={{ ...tick(42, height - 56), borderTop: "none", borderLeft: `1px solid ${COLORS.line}`, borderBottom: `1px solid ${COLORS.line}` }} />
      <div style={{ ...tick(width - 56, height - 56, true), borderTop: "none", borderRight: `1px solid ${COLORS.line}`, borderBottom: `1px solid ${COLORS.line}` }} />

      {/* top chrome */}
      <div
        style={{
          position: "absolute",
          left: 96,
          right: 96,
          top: 54,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          opacity: 0.55 * chromeOpacity + 0.15,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 13 }}>
          <BrandMark size={27} />
          <div style={{ display: "flex", alignItems: "baseline", gap: 9 }}>
            <span
              style={{
                fontFamily: FONT.mono,
                fontSize: 14,
                letterSpacing: "0.2em",
                color: COLORS.ink,
              }}
            >
              AGENT TAMIL
            </span>
            <span style={{ fontFamily: FONT.mono, fontSize: 12, color: COLORS.faint }}>/</span>
            <span
              style={{
                fontFamily: FONT.mono,
                fontSize: 12,
                letterSpacing: "0.16em",
                color: COLORS.muted,
              }}
            >
              MOTION STUDIO
            </span>
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <span
            style={{
              fontFamily: FONT.mono,
              fontSize: 12,
              letterSpacing: "0.18em",
              color: COLORS.muted,
              textTransform: "uppercase",
            }}
          >
            {scene?.section ?? ""}
          </span>
          <span style={{ width: 1, height: 13, background: COLORS.line }} />
          <span
            style={{
              fontFamily: FONT.mono,
              fontSize: 12,
              letterSpacing: "0.12em",
              color: COLORS.accent,
            }}
          >
            {nn(sceneIndex + 1)} / {nn(timeline.scenes.length)}
          </span>
        </div>
      </div>

      {/* hairline under chrome */}
      <div
        style={{
          position: "absolute",
          left: 96,
          right: 96,
          top: 100,
          height: 1,
          background: `linear-gradient(90deg, ${COLORS.line} 0%, ${COLORS.line}88 70%, transparent 100%)`,
          opacity: 0.5,
        }}
      />

      {/* bottom chrome */}
      <div
        style={{
          position: "absolute",
          left: 96,
          right: 96,
          bottom: 44,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          opacity: 0.58,
        }}
      >
        <div style={{ display: "flex", gap: 18, alignItems: "center" }}>
          <span
            style={{
              fontFamily: FONT.mono,
              fontSize: 12,
              letterSpacing: "0.1em",
              color: COLORS.muted,
              fontVariantNumeric: "tabular-nums",
            }}
          >
            {timecode(seconds, fps)}
          </span>
          <span style={{ width: 22, height: 1, background: COLORS.line }} />
          <span
            style={{
              fontFamily: FONT.mono,
              fontSize: 11,
              letterSpacing: "0.15em",
              color: COLORS.faint,
              textTransform: "uppercase",
            }}
          >
            {timeline.title}
          </span>
        </div>
        <span
          style={{
            fontFamily: FONT.mono,
            fontSize: 11,
            letterSpacing: "0.13em",
            color: COLORS.faint,
          }}
        >
          {timeline.width}×{timeline.height} · {timeline.fps} FPS
        </span>
      </div>

      {/* progress */}
      <div
        style={{
          position: "absolute",
          left: 0,
          bottom: 0,
          height: 2,
          width: `${progress * 100}%`,
          background: `linear-gradient(90deg, ${COLORS.accent} 0%, ${COLORS.accent2} 100%)`,
          boxShadow: `0 0 14px ${COLORS.accent}66`,
        }}
      />
    </AbsoluteFill>
  );
}
