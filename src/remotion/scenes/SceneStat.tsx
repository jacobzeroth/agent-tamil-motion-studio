import React from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import type { TimelineScene } from "../../shared/types";
import { COLORS, FONT, withAlpha } from "../theme";
import { easeOut, riseIn, springIn } from "../lib/anim";
import { Eyebrow, MonoLabel, TamilLine } from "../components/Text";
import { SceneBackdrop, SceneCanvas } from "../components/SceneCanvas";
import { fitHeadline, fitSingleLine } from "../lib/type";

function parseDisplay(display: string): { value: number; decimals: number; suffix: string; prefix: string } {
  const match = display.replace(/,/g, "").match(/^([^\d.-]*)(-?\d+(?:\.\d+)?)(.*)$/);
  if (!match) return { value: 0, decimals: 0, prefix: "", suffix: display };
  const numeric = match[2];
  const decimals = numeric.includes(".") ? numeric.split(".")[1].length : 0;
  return {
    value: Number(numeric),
    decimals,
    prefix: match[1] ?? "",
    suffix: (match[3] ?? "").trim(),
  };
}

function formatCount(value: number, decimals: number): string {
  if (decimals > 0) {
    return value.toFixed(decimals).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  }
  return Math.round(value).toLocaleString("en-IN");
}

/**
 * Big-number shot. The figure counts up from the frame the narration reaches
 * it, and any comparison bars in the same breath grow cue by cue.
 */
export function SceneStat({ scene }: { scene: TimelineScene }) {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const portrait = height > width;
  const content = scene.content;
  const seconds = frame / fps;

  const display = content.big?.[0] ?? content.title ?? "0";
  const parsed = parseDisplay(display);
  const countP = easeOut(riseIn(frame, fps, 0.3, 1.5));
  const counted = formatCount(parsed.value * countP, parsed.decimals);
  const bigText = `${parsed.prefix}${counted}${parsed.suffix ? ` ${parsed.suffix}` : ""}`;
  const bigSize = fitSingleLine(bigText, portrait ? 900 : 980, portrait ? 170 : 190, 56).size;

  const title = content.title ?? scene.narration;
  const headline = fitHeadline(title, portrait ? 900 : 760, portrait ? 40 : 46, 26, 3);
  const bars = (content.bars ?? []).slice(0, 3);
  const maxBar = Math.max(1, ...bars.map((bar) => bar.value));
  const cueStarts = scene.cues.map((cue) => cue.start);
  const pop = springIn(frame, fps, 0.25, { damping: 20, stiffness: 120 });

  const numberBlock = (
    <div>
      <div
        style={{
          fontFamily: FONT.sans,
          fontWeight: 700,
          fontSize: bigSize,
          lineHeight: 0.98,
          letterSpacing: "-0.045em",
          color: COLORS.accent2,
          transform: `scale(${0.94 + pop * 0.06})`,
          transformOrigin: "left bottom",
          textShadow: `0 0 60px ${withAlpha(COLORS.accent, 0.35)}`,
        }}
      >
        {bigText}
      </div>
      <div style={{ marginTop: 18 }}>
        {headline.lines.map((line, i) => (
          <div
            key={i}
            style={{
              fontFamily: FONT.sans,
              fontWeight: 600,
              fontSize: headline.size,
              lineHeight: 1.22,
              color: COLORS.ink,
            }}
          >
            {line}
          </div>
        ))}
      </div>
      {content.subline ? (
        <TamilLine delay={0.6} size={portrait ? 21 : 24} maxWidth={portrait ? 900 : 800} style={{ marginTop: 14 }}>
          {content.subline}
        </TamilLine>
      ) : null}
    </div>
  );

  const barsBlock = bars.length ? (
    <div style={{ display: "flex", flexDirection: "column", gap: portrait ? 20 : 26 }}>
      {bars.map((bar, i) => {
        const start = Math.min(
          cueStarts[i] ?? 0.4 + i * 0.7,
          Math.max(0.15, scene.durationSec - 0.7),
        );
        const p = riseIn(frame, fps, start, 0.9);
        const active = seconds >= start - 0.05;
        return (
          <div key={`${bar.label}-${i}`}>
            <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 16 }}>
              <MonoLabel size={11} color={active ? COLORS.muted : COLORS.faint}>
                {bar.label}
              </MonoLabel>
              <span
                style={{
                  fontFamily: FONT.sans,
                  fontSize: portrait ? 24 : 28,
                  fontWeight: 600,
                  color: active ? COLORS.accent2 : COLORS.dim,
                }}
              >
                {bar.display ?? bar.value}
              </span>
            </div>
            <div
              style={{
                marginTop: 10,
                height: portrait ? 18 : 22,
                borderRadius: 99,
                background: COLORS.surface,
                border: `1px solid ${COLORS.line}`,
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  height: "100%",
                  width: `${Math.max(2, (bar.value / maxBar) * 100 * p)}%`,
                  borderRadius: 99,
                  background: `linear-gradient(90deg, ${COLORS.accent}, ${COLORS.accent2})`,
                }}
              />
            </div>
          </div>
        );
      })}
    </div>
  ) : null;

  return (
    <SceneCanvas scene={scene}>
      <SceneBackdrop variant="orbit" />
      <Eyebrow delay={0.1}>{content.eyebrow ?? scene.section}</Eyebrow>

      {portrait ? (
        <div style={{ marginTop: 30, display: "flex", flexDirection: "column", gap: 38 }}>
          {numberBlock}
          {barsBlock}
        </div>
      ) : (
        <div style={{ flex: 1, display: "flex", flexDirection: "column", marginTop: 36 }}>
          {numberBlock}
          {barsBlock ? (
            <div style={{ marginTop: "auto", paddingTop: 36, maxWidth: 1320 }}>{barsBlock}</div>
          ) : null}
        </div>
      )}

      <div
        style={{
          position: "absolute",
          left: 0,
          bottom: 0,
          display: "flex",
          alignItems: "center",
          gap: 10,
          opacity: riseIn(frame, fps, 0.7, 0.5),
        }}
      >
        <span style={{ width: 6, height: 6, borderRadius: 99, background: COLORS.accent }} />
        <MonoLabel size={10} color={COLORS.accent}>
          {content.stamp ?? "THE NUMBER TO REMEMBER"}
        </MonoLabel>
      </div>
    </SceneCanvas>
  );
}
