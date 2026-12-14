import React from "react";
import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { BrainCircuit, Cpu, RotateCw, Sparkles, Wrench } from "lucide-react";
import type { FormulaItem, TimelineScene } from "../../shared/types";
import { COLORS, FONT , withAlpha } from "../theme";
import { riseIn, springIn } from "../lib/anim";
import { Eyebrow, KineticHeadline, MonoLabel, TamilLine } from "../components/Text";
import { SceneBackdrop, SceneCanvas } from "../components/SceneCanvas";

const ICONS = [Cpu, Wrench, RotateCw];

export function SceneDefinition({ scene }: { scene: TimelineScene }) {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const portrait = height > width;
  const content = scene.content;
  const seconds = frame / fps;
  const items: FormulaItem[] = (Array.isArray(content.formula)
    ? content.formula
    : [
        { label: "MODEL", tamil: "புரிந்து கொள்ளும்", detail: "language · reasoning" },
        { label: "TOOLS", tamil: "உலகில் செயல்படும்", detail: "browser · code · files" },
        { label: "LOOP", tamil: "மறுபடியும் முயற்சிக்கும்", detail: "observe · act · repeat" },
      ]) as FormulaItem[];

  const starts = scene.cues.map((cue) => cue.start);
  const cardStart = (i: number) => starts[i + 1] ?? 1.4 + i * 1.1;
  const resultStart = (starts[3] ?? 4) + 0.5;
  const crossStart = starts[0] ?? 0.3;

  const crossP = riseIn(frame, fps, crossStart + 0.25, 0.5);
  const crossLine = interpolate(seconds, [crossStart + 0.55, crossStart + 1.05], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const resultP = springIn(frame, fps, resultStart, { damping: 18, stiffness: 120 });
  const resultGlow = Math.max(0, 1 - Math.max(0, seconds - resultStart) / 1.4);

  const cardW = portrait ? 880 : 360;
  const cardH = portrait ? 186 : 308;

  return (
    <SceneCanvas scene={scene}>
      <SceneBackdrop variant="grid" />

      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          gap: 40,
        }}
      >
        <div style={{ maxWidth: portrait ? "100%" : 1120 }}>
          <Eyebrow delay={0.1}>{content.eyebrow ?? "02 — DEFINITION"}</Eyebrow>
          <div style={{ marginTop: 20 }}>
            <KineticHeadline
              delay={0.22}
              size={portrait ? 62 : 70}
              lineHeight={1.16}
              lines={[
                {
                  parts: [
                    { text: "ஒரு" },
                    { text: "AI Agent", accent: true },
                    { text: "=" },
                  ],
                },
              ]}
            />
          </div>
          <TamilLine delay={0.5} size={portrait ? 23 : 25} maxWidth={820} style={{ marginTop: 16 }}>
            {content.subline}
          </TamilLine>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 12,
              marginTop: 22,
              opacity: crossP,
            }}
          >
            <div
              style={{
                position: "relative",
                padding: "7px 12px",
                border: `1px solid ${COLORS.line}`,
                borderRadius: 7,
                fontFamily: FONT.mono,
                fontSize: 12,
                letterSpacing: "0.14em",
                color: COLORS.faint,
              }}
            >
              CHAT WINDOW
              <div
                style={{
                  position: "absolute",
                  left: 8,
                  top: "50%",
                  height: 1,
                  width: `calc(${crossLine * 100}% - 16px)`,
                  background: COLORS.danger,
                  transform: "rotate(-4deg)",
                }}
              />
            </div>
            <span style={{ color: COLORS.faint, fontFamily: FONT.mono, fontSize: 12 }}>→</span>
            <MonoLabel color={COLORS.accent} size={12}>
              WORKING SYSTEM
            </MonoLabel>
          </div>
        </div>

        {!portrait ? (
          <div
            style={{
              width: 300,
              borderTop: `1px solid ${COLORS.line}`,
              paddingTop: 16,
              opacity: riseIn(frame, fps, 0.6, 0.6),
            }}
          >
            <MonoLabel size={11} color={COLORS.faint}>
              DEFINITION / 01
            </MonoLabel>
            <div
              style={{
                marginTop: 10,
                fontFamily: FONT.mono,
                fontSize: 14,
                lineHeight: 1.5,
                letterSpacing: "0.08em",
                color: COLORS.accent,
              }}
            >
              {content.stamp ?? "A MODEL THAT ACTS."}
            </div>
            <div style={{ marginTop: 14, height: 1, background: COLORS.line }} />
          </div>
        ) : null}
      </div>

      <div
        style={{
          marginTop: portrait ? 40 : 54,
          display: "flex",
          flexDirection: portrait ? "column" : "row",
          alignItems: "center",
          justifyContent: "center",
          gap: portrait ? 8 : 18,
        }}
      >
        {items.map((item, i) => {
          const Icon = ICONS[i % ICONS.length];
          const start = cardStart(i);
          const active = seconds >= start - 0.04;
          const p = riseIn(frame, fps, 0.35 + i * 0.1, 0.5);
          const pop = springIn(frame, fps, start, { damping: 17, stiffness: 180 });
          const glow = active ? Math.max(0, 1 - Math.max(0, seconds - start) / 1.1) : 0;
          const lift = active ? interpolate(seconds, [start, start + 0.4], [0, 5], { extrapolateRight: "clamp" }) : 0;
          return (
            <React.Fragment key={item.label}>
              {i > 0 ? (
                <div
                  style={{
                    fontFamily: FONT.mono,
                    fontSize: portrait ? 26 : 34,
                    color: active ? COLORS.accent : COLORS.line,
                    opacity: portrait ? 0.8 : 1,
                    transform: portrait ? "rotate(90deg)" : undefined,
                  }}
                >
                  +
                </div>
              ) : null}
              <div
                style={{
                  width: cardW,
                  height: cardH,
                  borderRadius: 22,
                  border: `1px solid ${active ? COLORS.accentLine : COLORS.line}`,
                  background: active
                    ? `linear-gradient(180deg, ${withAlpha(COLORS.accent, 0.09)}, ${withAlpha(COLORS.panel, 0.97)} 62%)`
                    : `linear-gradient(180deg, ${COLORS.panel}, ${COLORS.surface})`,
                  opacity: p,
                  transform: `translateY(${(1 - p) * 26 - lift}px) scale(${0.985 + pop * 0.015})`,
                  boxShadow: active ? `0 30px 80px -45px ${COLORS.accent}88` : "0 24px 60px -40px #000",
                  position: "relative",
                  overflow: "hidden",
                  display: "flex",
                  flexDirection: portrait ? "row" : "column",
                  alignItems: portrait ? "center" : "stretch",
                  gap: portrait ? 26 : 0,
                  padding: portrait ? "24px 30px" : "26px 26px 24px",
                }}
              >
                <div
                  style={{
                    position: "absolute",
                    inset: 0,
                    background: `radial-gradient(260px 160px at 20% 0%, ${COLORS.accent}${Math.round(
                      glow * 50,
                    )
                      .toString(16)
                      .padStart(2, "0")}, transparent 70%)`,
                    pointerEvents: "none",
                  }}
                />
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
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
                  <div
                    style={{
                      width: 42,
                      height: 42,
                      borderRadius: 12,
                      border: `1px solid ${active ? COLORS.accentLine : COLORS.line}`,
                      background: active ? COLORS.accentSoft : "rgba(255,255,255,0.02)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Icon size={20} color={active ? COLORS.accent : COLORS.muted} strokeWidth={1.7} />
                  </div>
                </div>

                <div style={{ marginTop: portrait ? 0 : 28, flex: 1 }}>
                  <div
                    style={{
                      fontFamily: FONT.mono,
                      fontSize: portrait ? 24 : 28,
                      fontWeight: 500,
                      letterSpacing: "0.1em",
                      color: active ? COLORS.ink : COLORS.dim,
                    }}
                  >
                    {item.label}
                  </div>
                  <div
                    style={{
                      fontFamily: FONT.sans,
                      fontSize: portrait ? 21 : 23,
                      fontWeight: 500,
                      color: active ? COLORS.accent2 : COLORS.muted,
                      marginTop: 8,
                    }}
                  >
                    {item.tamil}
                  </div>
                  <div
                    style={{
                      fontFamily: FONT.mono,
                      fontSize: 11,
                      letterSpacing: "0.08em",
                      color: COLORS.faint,
                      marginTop: 14,
                    }}
                  >
                    {item.detail}
                  </div>
                </div>
              </div>
            </React.Fragment>
          );
        })}

        {!portrait ? (
          <div
            style={{
              fontFamily: FONT.mono,
              fontSize: 34,
              color: resultP > 0 ? COLORS.accent : COLORS.line,
            }}
          >
            =
          </div>
        ) : null}

        <div
          style={{
            width: portrait ? 880 : 250,
            height: portrait ? 118 : cardH,
            borderRadius: 22,
            border: `1px solid ${resultP > 0 ? COLORS.accent : COLORS.line}`,
            background: `linear-gradient(180deg, ${withAlpha(COLORS.accent, 0.13)}, ${withAlpha(COLORS.accent, 0.02)})`,
            display: "flex",
            flexDirection: portrait ? "row" : "column",
            alignItems: "center",
            justifyContent: "center",
            gap: 12,
            opacity: resultP,
            transform: `translateY(${(1 - resultP) * 20}px) scale(${0.94 + resultP * 0.06})`,
            boxShadow: `0 0 80px -30px ${COLORS.accent}${Math.round(resultGlow * 180)
              .toString(16)
              .padStart(2, "0")}`,
          }}
        >
          <Sparkles size={portrait ? 26 : 32} color={COLORS.accent} strokeWidth={1.6} />
          <div style={{ textAlign: "center" }}>
            <div
              style={{
                fontFamily: FONT.mono,
                fontSize: portrait ? 20 : 24,
                letterSpacing: "0.16em",
                color: COLORS.accent,
              }}
            >
              AGENT
            </div>
            <div style={{ fontFamily: FONT.mono, fontSize: 10, letterSpacing: "0.14em", color: COLORS.faint, marginTop: 5 }}>
              ACTS
            </div>
          </div>
        </div>
      </div>

      <div
        style={{
          position: "absolute",
          left: 0,
          bottom: 0,
          display: "flex",
          alignItems: "center",
          gap: 12,
          opacity: riseIn(frame, fps, 1.2, 0.7),
        }}
      >
        <span style={{ width: 22, height: 22, borderRadius: 99, border: `1px solid ${COLORS.line}`, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <BrainCircuit size={11} color={COLORS.muted} strokeWidth={1.8} />
        </span>
        <MonoLabel size={10} color={COLORS.faint}>
          THE MODEL IS THE BRAIN — NOT THE WHOLE AGENT
        </MonoLabel>
      </div>
    </SceneCanvas>
  );
}
