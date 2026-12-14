import React from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import { ArrowUpRight, CircleDot } from "lucide-react";
import type { TimelineScene } from "../../shared/types";
import { COLORS, FONT , withAlpha } from "../theme";
import { riseIn, springIn } from "../lib/anim";
import { Eyebrow, KineticHeadline, MonoLabel, TamilLine } from "../components/Text";
import { SceneBackdrop, SceneCanvas } from "../components/SceneCanvas";
import { fitHeadline } from "../lib/type";

/**
 * Generic teaching scene. Used by the storyboard planner for narration that
 * does not map to one of the specialised explainer templates. Everything is
 * driven by the scene content document, so it works for any topic.
 */
export function SceneConcept({ scene }: { scene: TimelineScene }) {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const portrait = height > width;
  const content = scene.content;
  const seconds = frame / fps;

  const points =
    content.points && content.points.length > 0
      ? content.points
      : [
          { label: "IDEA", tamil: "மையக் கருத்து", detail: "what this means" },
          { label: "WHY", tamil: "ஏன் முக்கியம்", detail: "why it matters" },
          { label: "HOW", tamil: "எப்படி செய்வது", detail: "how to apply it" },
        ];

  const cueStarts = scene.cues.map((cue) => cue.start);
  const title = content.title ?? scene.narration;
  const headline = fitHeadline(
    title,
    portrait ? 900 : 1120,
    portrait ? 54 : 66,
    34,
    2,
  );
  const headerDelay = 0.12;

  return (
    <SceneCanvas scene={scene}>
      <SceneBackdrop variant="grid" />

      <div
        style={{
          position: "absolute",
          right: portrait ? -10 : 30,
          top: portrait ? -120 : -130,
          fontFamily: FONT.mono,
          fontSize: portrait ? 360 : 480,
          fontWeight: 500,
          lineHeight: 1,
          letterSpacing: "-0.08em",
          color: "rgba(245,245,245,0.022)",
          pointerEvents: "none",
        }}
      >
        {String((scene.index % 9) + 1).padStart(2, "0")}
      </div>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 30 }}>
        <div style={{ maxWidth: portrait ? "100%" : 1200 }}>
          <Eyebrow delay={headerDelay}>{content.eyebrow ?? scene.section}</Eyebrow>
          <div style={{ marginTop: portrait ? 18 : 22 }}>
            <KineticHeadline
              delay={headerDelay + 0.1}
              size={headline.size}
              lineHeight={1.18}
              lines={headline.lines.map((line) => ({ parts: [{ text: line }] }))}
            />
          </div>
          {content.subline ? (
            <TamilLine
              delay={headerDelay + 0.4}
              size={portrait ? 22 : 24}
              maxWidth={portrait ? 900 : 960}
              style={{ marginTop: 16 }}
            >
              {content.subline}
            </TamilLine>
          ) : null}
        </div>

        {!portrait ? (
          <div style={{ textAlign: "right", opacity: riseIn(frame, fps, 0.5, 0.6), paddingTop: 6 }}>
            <MonoLabel size={10} color={COLORS.faint}>
              {content.kicker ?? "CONCEPT BREAKDOWN"}
            </MonoLabel>
            <div style={{ marginTop: 9, height: 1, width: 220, background: COLORS.line, marginLeft: "auto" }} />
          </div>
        ) : null}
      </div>

      <div
        style={{
          marginTop: portrait ? 34 : 48,
          display: "flex",
          flexDirection: portrait ? "column" : "row",
          gap: portrait ? 12 : 20,
        }}
      >
        {points.slice(0, 3).map((point, i) => {
          const start = cueStarts[i] ?? 0.8 + i * 1.2;
          const active = seconds >= start - 0.05;
          const pop = springIn(frame, fps, start, { damping: 20, stiffness: 130 });
          const p = riseIn(frame, fps, 0.4 + i * 0.1, 0.5);
          return (
            <div
              key={`${point.label}-${i}`}
              style={{
                flex: portrait ? "none" : 1,
                minHeight: portrait ? 138 : 286,
                borderRadius: 20,
                border: `1px solid ${active ? COLORS.accentLine : COLORS.line}`,
                background: active
                  ? `linear-gradient(180deg, ${withAlpha(COLORS.accent, 0.09)}, ${COLORS.panel} 72%)`
                  : "linear-gradient(180deg, #181F1B, #141A17)",
                padding: portrait ? "22px 24px" : "26px 26px 24px",
                display: "flex",
                flexDirection: portrait ? "row" : "column",
                alignItems: portrait ? "center" : "stretch",
                gap: portrait ? 22 : 0,
                opacity: p,
                transform: `translateY(${(1 - p) * 22}px) scale(${0.99 + pop * 0.01})`,
                boxShadow: active ? `0 34px 80px -55px ${COLORS.accent}cc` : "0 24px 60px -46px #000",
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
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", width: portrait ? 90 : "100%" }}>
                <span
                  style={{
                    fontFamily: FONT.mono,
                    fontSize: 11,
                    letterSpacing: "0.18em",
                    color: active ? COLORS.accent : COLORS.faint,
                  }}
                >
                  {String(i + 1).padStart(2, "0")}
                </span>
                <span
                  style={{
                    width: 30,
                    height: 30,
                    borderRadius: 99,
                    border: `1px solid ${active ? COLORS.accentLine : COLORS.line}`,
                    background: active ? COLORS.accentSoft : "rgba(255,255,255,0.02)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <CircleDot size={13} color={active ? COLORS.accent : COLORS.muted} strokeWidth={2} />
                </span>
              </div>

              <div style={{ flex: 1, marginTop: portrait ? 0 : "auto" }}>
                <div
                  style={{
                    fontFamily: FONT.mono,
                    fontSize: portrait ? 18 : 20,
                    letterSpacing: "0.1em",
                    color: active ? COLORS.ink : COLORS.dim,
                  }}
                >
                  {point.label}
                </div>
                {point.tamil ? (
                  <div
                    style={{
                      fontFamily: FONT.sans,
                      fontWeight: 500,
                      color: active ? COLORS.accent2 : COLORS.muted,
                      marginTop: 6,
                    }}
                  >
                    {(() => {
                      const fitted = fitHeadline(
                        point.tamil,
                        portrait ? 650 : 492,
                        portrait ? 17 : 20,
                        13,
                        3,
                      );
                      return fitted.lines.map((line, lineIndex) => (
                        <div
                          key={lineIndex}
                          style={{ fontSize: fitted.size, lineHeight: 1.32 }}
                        >
                          {line}
                        </div>
                      ));
                    })()}
                  </div>
                ) : null}
                {point.detail ? (
                  <div
                    style={{
                      fontFamily: FONT.sans,
                      fontSize: portrait ? 13 : 14,
                      lineHeight: 1.45,
                      color: COLORS.faint,
                      marginTop: portrait ? 4 : 12,
                    }}
                  >
                    {point.detail}
                  </div>
                ) : null}
              </div>

              {!portrait ? (
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    paddingTop: 14,
                    borderTop: `1px solid ${COLORS.line}`,
                  }}
                >
                  <span
                    style={{
                      fontFamily: FONT.mono,
                      fontSize: 9,
                      letterSpacing: "0.1em",
                      color: active ? COLORS.accent : COLORS.faint,
                    }}
                  >
                    {active ? "ON SCREEN" : "STANDBY"}
                  </span>
                  <ArrowUpRight size={13} color={active ? COLORS.accent : COLORS.faint} strokeWidth={1.8} />
                </div>
              ) : null}
            </div>
          );
        })}
      </div>

      <div
        style={{
          position: "absolute",
          left: 0,
          bottom: 0,
          display: "flex",
          alignItems: "center",
          gap: 10,
          opacity: riseIn(frame, fps, (cueStarts[points.length - 1] ?? 1) + 0.2, 0.5),
        }}
      >
        <span style={{ width: 6, height: 6, borderRadius: 99, background: COLORS.accent }} />
        <MonoLabel size={10} color={COLORS.accent}>
          {content.stamp ?? "ONE IDEA AT A TIME"}
        </MonoLabel>
      </div>
    </SceneCanvas>
  );
}
