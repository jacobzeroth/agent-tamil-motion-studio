import React from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import { ArrowUpRight, CircleDot } from "lucide-react";
import type { TimelineScene } from "../../shared/types";
import { COLORS, FONT, withAlpha } from "../theme";
import { riseIn, springIn } from "../lib/anim";
import { Eyebrow, MonoLabel, TamilLine } from "../components/Text";
import { SceneBackdrop, SceneCanvas } from "../components/SceneCanvas";
import { fitHeadline } from "../lib/type";

/**
 * Word-spotlight shot. One key term fills the frame; each word of the term
 * springs in when the narration reaches it, then the gloss and supporting
 * points light up cue by cue.
 */
export function SceneKeyword({ scene }: { scene: TimelineScene }) {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const portrait = height > width;
  const content = scene.content;
  const seconds = frame / fps;

  const term = content.term ?? content.title ?? scene.narration;
  const termWords = term.split(/\s+/).filter(Boolean).slice(0, 5);
  const gloss = content.gloss ?? content.subline;
  const points =
    content.points && content.points.length > 0
      ? content.points
      : [{ label: "MEANING", tamil: gloss ?? term, detail: "" }];
  const examples = content.examples ?? [];
  const cueStarts = scene.cues.map((cue) => cue.start);
  const fitted = fitHeadline(term, portrait ? 900 : 1500, portrait ? 120 : 148, 44, 2);

  const wordDelay = (word: string, index: number): number => {
    const cueWord = scene.cues
      .flatMap((cue) => cue.words)
      .find((w) => w.text.replace(/[^A-Za-z0-9-]/g, "").toLowerCase() === word.replace(/[^A-Za-z0-9-]/g, "").toLowerCase());
    return cueWord ? Math.max(0.1, cueWord.start) : 0.15 + index * 0.24;
  };

  return (
    <SceneCanvas scene={scene}>
      <SceneBackdrop variant="spotlight" />

      {/* Ghost term backdrop — the word floods the frame behind the type. */}
      <div
        aria-hidden
        style={{
          position: "absolute",
          right: portrait ? -30 : -10,
          top: portrait ? 120 : 60,
          fontFamily: FONT.sans,
          fontWeight: 700,
          fontSize: portrait ? 220 : 330,
          lineHeight: 1,
          letterSpacing: "-0.05em",
          color: COLORS.accent,
          opacity: 0.055,
          pointerEvents: "none",
          userSelect: "none",
        }}
      >
        {termWords[0] ?? term}
      </div>

      <Eyebrow delay={0.1}>{content.eyebrow ?? scene.section}</Eyebrow>

      <div style={{ marginTop: portrait ? 26 : 34, textAlign: "center" }}>
        {fitted.lines.map((line, lineIndex) => (
          <div
            key={lineIndex}
            style={{
              fontFamily: FONT.sans,
              fontWeight: 700,
              fontSize: fitted.size,
              lineHeight: 1.04,
              letterSpacing: "-0.045em",
              color: COLORS.ink,
              display: "flex",
              flexWrap: "wrap",
              justifyContent: "center",
              gap: "0.24em",
            }}
          >
            {line.split(/\s+/).filter(Boolean).map((word, wordIndex) => {
              const globalIndex = lineIndex * 3 + wordIndex;
              const delay = wordDelay(word, globalIndex);
              const pop = springIn(frame, fps, delay, { damping: 18, stiffness: 140 });
              const p = riseIn(frame, fps, delay, 0.45);
              return (
                <span
                  key={`${word}-${wordIndex}`}
                  style={{
                    display: "inline-block",
                    color: wordIndex === 0 ? COLORS.accent2 : COLORS.ink,
                    opacity: p,
                    transform: `translateY(${(1 - p) * 34}px) scale(${0.86 + pop * 0.14})`,
                  }}
                >
                  {word}
                </span>
              );
            })}
          </div>
        ))}
        <div
          style={{
            margin: "22px auto 0",
            height: 6,
            width: 340,
            maxWidth: "60%",
            borderRadius: 99,
            background: `linear-gradient(90deg, ${COLORS.accent}, ${COLORS.accent2})`,
            transform: `scaleX(${riseIn(frame, fps, 0.45, 0.8)})`,
            transformOrigin: "center",
            boxShadow: `0 0 22px ${withAlpha(COLORS.accent, 0.45)}`,
          }}
        />
      </div>

      {gloss ? (
        <TamilLine
          delay={0.55}
          size={portrait ? 24 : 28}
          maxWidth={portrait ? 900 : 1180}
          style={{ marginTop: 24, marginLeft: "auto", marginRight: "auto", textAlign: "center" }}
        >
          {gloss}
        </TamilLine>
      ) : null}

      <div
        style={{
          marginTop: portrait ? 30 : 44,
          display: "flex",
          flexDirection: portrait ? "column" : "row",
          gap: portrait ? 12 : 18,
        }}
      >
        {points.slice(0, 3).map((point, i) => {
          const fallbackStart =
            points.length > 1
              ? 0.35 + (i / points.length) * Math.max(0.3, scene.durationSec * 0.55)
              : 0.35;
          const start = Math.min(
            cueStarts[i] ?? fallbackStart,
            Math.max(0.15, scene.durationSec - 0.5),
          );
          const active = seconds >= start - 0.05;
          const p = riseIn(frame, fps, start, 0.5);
          const pop = springIn(frame, fps, start, { damping: 20, stiffness: 130 });
          return (
            <div
              key={`${point.label}-${i}`}
              style={{
                flex: portrait ? "none" : 1,
                borderRadius: 18,
                border: `1px solid ${active ? COLORS.accentLine : COLORS.line}`,
                background: active
                  ? `linear-gradient(180deg, ${withAlpha(COLORS.accent, 0.09)}, ${COLORS.panel} 75%)`
                  : COLORS.panel,
                padding: "20px 22px",
                opacity: p,
                transform: `translateY(${(1 - p) * 22}px) scale(${0.98 + pop * 0.02})`,
                position: "relative",
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  position: "absolute",
                  left: 0,
                  top: 0,
                  bottom: 0,
                  width: 3,
                  background: active ? COLORS.accent : "transparent",
                }}
              />
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <CircleDot size={14} color={active ? COLORS.accent : COLORS.muted} strokeWidth={2} />
                <span
                  style={{
                    fontFamily: FONT.mono,
                    fontSize: 13,
                    letterSpacing: "0.12em",
                    color: active ? COLORS.ink : COLORS.dim,
                  }}
                >
                  {point.label}
                </span>
                <ArrowUpRight
                  size={13}
                  color={active ? COLORS.accent : COLORS.faint}
                  style={{ marginLeft: "auto" }}
                />
              </div>
              {point.tamil ? (
                <div
                  style={{
                    marginTop: 10,
                    fontFamily: FONT.sans,
                    fontSize: portrait ? 19 : 21,
                    lineHeight: 1.35,
                    color: active ? COLORS.accent2 : COLORS.muted,
                  }}
                >
                  {point.tamil}
                </div>
              ) : null}
            </div>
          );
        })}
      </div>

      {examples.length ? (
        <div
          style={{
            marginTop: portrait ? 22 : 30,
            display: "flex",
            flexWrap: "wrap",
            gap: 10,
            opacity: riseIn(frame, fps, (cueStarts[cueStarts.length - 1] ?? 1) + 0.15, 0.5),
          }}
        >
          {examples.slice(0, 3).map((example, i) => (
            <span
              key={i}
              style={{
                borderRadius: 99,
                border: `1px solid ${COLORS.accentLine}`,
                background: COLORS.accentSoft,
                color: COLORS.accent2,
                padding: "8px 16px",
                fontFamily: FONT.sans,
                fontSize: portrait ? 16 : 18,
              }}
            >
              {example}
            </span>
          ))}
        </div>
      ) : null}

      <div
        style={{
          position: "absolute",
          left: 0,
          bottom: 0,
          display: "flex",
          alignItems: "center",
          gap: 10,
          opacity: riseIn(frame, fps, 0.8, 0.5),
        }}
      >
        <span style={{ width: 6, height: 6, borderRadius: 99, background: COLORS.accent }} />
        <MonoLabel size={10} color={COLORS.accent}>
          {content.stamp ?? "ONE WORD AT A TIME"}
        </MonoLabel>
      </div>
    </SceneCanvas>
  );
}
