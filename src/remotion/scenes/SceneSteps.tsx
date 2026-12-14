import React from "react";
import { Check } from "lucide-react";
import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import type { TimelineScene } from "../../shared/types";
import { COLORS, FONT, withAlpha } from "../theme";
import { riseIn, springIn } from "../lib/anim";
import { Eyebrow, MonoLabel } from "../components/Text";
import { SceneBackdrop, SceneCanvas } from "../components/SceneCanvas";
import { fitHeadline } from "../lib/type";

/**
 * Process shot. Steps appear one by one as the narration reaches them; the
 * connecting line draws ahead to the active step and finished steps check off.
 */
export function SceneSteps({ scene }: { scene: TimelineScene }) {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const portrait = height > width;
  const content = scene.content;
  const seconds = frame / fps;

  const steps =
    content.steps && content.steps.length > 0
      ? content.steps
      : (content.points ?? []).map((point) => ({ label: point.label, tamil: point.tamil ?? "" }));
  const cueStarts = scene.cues.map((cue) => cue.start);
  const stepStart = (i: number) => {
    const fraction = steps.length > 1 ? i / Math.max(1, steps.length - 1) : 0;
    const fallback = 0.3 + fraction * Math.max(0.3, scene.durationSec * 0.55);
    return Math.min(cueStarts[i] ?? fallback, Math.max(0.15, scene.durationSec - 0.4));
  };

  const firstStart = steps.length ? stepStart(0) : 0.6;
  const lastStart = steps.length ? stepStart(steps.length - 1) : firstStart;
  const lineProgress =
    steps.length > 1
      ? interpolate(seconds, [firstStart, lastStart], [0, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        })
      : riseIn(frame, fps, firstStart, 0.6);

  const title = content.title ?? "எப்படி வேலை செய்கிறது?";
  const headline = fitHeadline(title, portrait ? 900 : 1300, portrait ? 52 : 62, 32, 2);
  const nodeSize = portrait ? 52 : 58;

  return (
    <SceneCanvas scene={scene}>
      <SceneBackdrop variant="grid" />

      <div style={{ maxWidth: portrait ? "100%" : 1200 }}>
        <Eyebrow delay={0.1}>{content.eyebrow ?? scene.section}</Eyebrow>
        <div style={{ marginTop: portrait ? 18 : 22 }}>
          {headline.lines.map((line, i) => (
            <div
              key={i}
              style={{
                fontFamily: FONT.sans,
                fontWeight: 650,
                fontSize: headline.size,
                lineHeight: 1.16,
                letterSpacing: "-0.035em",
                color: COLORS.ink,
              }}
            >
              {line}
            </div>
          ))}
        </div>
      </div>

      {!portrait ? (
        <div style={{ marginTop: 64, position: "relative" }}>
          {/* Horizontal rail */}
          <div
            style={{
              position: "absolute",
              top: nodeSize / 2 - 1,
              left: nodeSize / 2,
              right: nodeSize / 2,
              height: 2,
              background: COLORS.line,
            }}
          />
          <div
            style={{
              position: "absolute",
              top: nodeSize / 2 - 1,
              left: nodeSize / 2,
              width: `calc((100% - ${nodeSize}px) * ${lineProgress})`,
              height: 2,
              background: `linear-gradient(90deg, ${COLORS.accent}, ${COLORS.accent2})`,
              boxShadow: `0 0 12px ${withAlpha(COLORS.accent, 0.5)}`,
            }}
          />
          <div style={{ display: "flex", gap: 20 }}>
            {steps.slice(0, 4).map((step, i) => {
              const start = stepStart(i);
              const active = seconds >= start - 0.05;
              const done = seconds >= stepStart(i + 1) - 0.05;
              const p = riseIn(frame, fps, start, 0.5);
              const pop = springIn(frame, fps, start, { damping: 20, stiffness: 130 });
              const fitted = fitHeadline(step.tamil ?? step.label, 400, 25, 15, 3);
              return (
                <div
                  key={`${step.label}-${i}`}
                  style={{
                    flex: 1,
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    opacity: p,
                    transform: `translateY(${(1 - p) * 24}px) scale(${0.98 + pop * 0.02})`,
                  }}
                >
                  <div
                    style={{
                      width: nodeSize,
                      height: nodeSize,
                      borderRadius: 99,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      background: active ? COLORS.accent : COLORS.panel,
                      border: `1px solid ${active ? COLORS.accent : COLORS.line}`,
                      color: active ? COLORS.accentInk : COLORS.faint,
                      fontFamily: FONT.mono,
                      fontSize: 18,
                      fontWeight: 600,
                      position: "relative",
                      zIndex: 1,
                      boxShadow: active ? `0 0 26px ${withAlpha(COLORS.accent, 0.55)}` : "none",
                    }}
                  >
                    {done ? <Check size={22} strokeWidth={2.6} /> : String(i + 1).padStart(2, "0")}
                  </div>
                  <div
                    style={{
                      marginTop: 22,
                      width: "100%",
                      borderRadius: 18,
                      border: `1px solid ${active ? COLORS.accentLine : COLORS.line}`,
                      background: active
                        ? `linear-gradient(180deg, ${withAlpha(COLORS.accent, 0.1)}, ${COLORS.panel} 80%)`
                        : COLORS.panel,
                      padding: "20px 22px",
                      textAlign: "center",
                    }}
                  >
                    <div
                      style={{
                        fontFamily: FONT.mono,
                        fontSize: 10,
                        letterSpacing: "0.16em",
                        color: active ? COLORS.accent : COLORS.faint,
                      }}
                    >
                      {step.label}
                    </div>
                    <div style={{ marginTop: 10 }}>
                      {fitted.lines.map((line, lineIndex) => (
                        <div
                          key={lineIndex}
                          style={{
                            fontFamily: FONT.sans,
                            fontWeight: 550,
                            fontSize: fitted.size,
                            lineHeight: 1.3,
                            color: active ? COLORS.ink : COLORS.dim,
                          }}
                        >
                          {line}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : null}

      {portrait ? (
      <div
        style={{
          marginTop: portrait ? 36 : 48,
          position: "relative",
          display: "flex",
          flexDirection: "column",
          gap: portrait ? 14 : 18,
          maxWidth: portrait ? "100%" : 1180,
        }}
      >
        {/* Connecting progress line */}
        <div
          style={{
            position: "absolute",
            left: nodeSize / 2 - 1,
            top: nodeSize / 2,
            bottom: nodeSize / 2,
            width: 2,
            background: COLORS.line,
          }}
        />
        <div
          style={{
            position: "absolute",
            left: nodeSize / 2 - 1,
            top: nodeSize / 2,
            height: `calc((100% - ${nodeSize}px) * ${lineProgress})`,
            width: 2,
            background: `linear-gradient(180deg, ${COLORS.accent}, ${COLORS.accent2})`,
            boxShadow: `0 0 12px ${withAlpha(COLORS.accent, 0.5)}`,
          }}
        />

        {steps.slice(0, 4).map((step, i) => {
          const start = stepStart(i);
          const active = seconds >= start - 0.05;
          const done = seconds >= stepStart(i + 1) - 0.05;
          const p = riseIn(frame, fps, start, 0.5);
          const pop = springIn(frame, fps, start, { damping: 20, stiffness: 130 });
          const fitted = fitHeadline(step.tamil ?? step.label, portrait ? 640 : 880, portrait ? 22 : 26, 15, 2);
          return (
            <div
              key={`${step.label}-${i}`}
              style={{
                display: "flex",
                alignItems: "center",
                gap: portrait ? 18 : 24,
                opacity: p,
                transform: `translateY(${(1 - p) * 24}px) scale(${0.99 + pop * 0.01})`,
              }}
            >
              <div
                style={{
                  width: nodeSize,
                  height: nodeSize,
                  borderRadius: 99,
                  flexShrink: 0,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  background: active ? COLORS.accent : COLORS.panel,
                  border: `1px solid ${active ? COLORS.accent : COLORS.line}`,
                  color: active ? COLORS.accentInk : COLORS.faint,
                  fontFamily: FONT.mono,
                  fontSize: 17,
                  fontWeight: 600,
                  position: "relative",
                  zIndex: 1,
                  boxShadow: active ? `0 0 26px ${withAlpha(COLORS.accent, 0.55)}` : "none",
                }}
              >
                {done ? <Check size={20} strokeWidth={2.6} /> : String(i + 1).padStart(2, "0")}
              </div>
              <div
                style={{
                  flex: 1,
                  borderRadius: 16,
                  border: `1px solid ${active ? COLORS.accentLine : COLORS.line}`,
                  background: active
                    ? `linear-gradient(180deg, ${withAlpha(COLORS.accent, 0.09)}, ${COLORS.panel} 78%)`
                    : COLORS.panel,
                  padding: portrait ? "16px 20px" : "18px 24px",
                  display: "flex",
                  alignItems: "baseline",
                  gap: 16,
                }}
              >
                <span
                  style={{
                    fontFamily: FONT.mono,
                    fontSize: 11,
                    letterSpacing: "0.14em",
                    color: active ? COLORS.accent : COLORS.faint,
                    flexShrink: 0,
                  }}
                >
                  {step.label}
                </span>
                <span>
                  {fitted.lines.map((line, lineIndex) => (
                    <span
                      key={lineIndex}
                      style={{
                        display: "block",
                        fontFamily: FONT.sans,
                        fontWeight: 550,
                        fontSize: fitted.size,
                        lineHeight: 1.3,
                        color: active ? COLORS.ink : COLORS.dim,
                      }}
                    >
                      {line}
                    </span>
                  ))}
                </span>
              </div>
            </div>
          );
        })}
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
          opacity: riseIn(frame, fps, lastStart + 0.15, 0.5),
        }}
      >
        <span style={{ width: 6, height: 6, borderRadius: 99, background: COLORS.accent }} />
        <MonoLabel size={10} color={COLORS.accent}>
          {content.stamp ?? "STEP BY STEP"}
        </MonoLabel>
      </div>
    </SceneCanvas>
  );
}
