import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { BrainCircuit, Eye, MousePointer2, RefreshCw } from "lucide-react";
import type { TimelineScene } from "../../shared/types";
import { COLORS, FONT , withAlpha } from "../theme";
import { activeIndex, riseIn, springIn } from "../lib/anim";
import { Eyebrow, KineticHeadline, MonoLabel, TamilLine } from "../components/Text";
import { SceneBackdrop, SceneCanvas } from "../components/SceneCanvas";

const NODE_ICONS = [Eye, BrainCircuit, MousePointer2];

function polar(cx: number, cy: number, r: number, deg: number) {
  const rad = (deg * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

export function SceneLoop({ scene }: { scene: TimelineScene }) {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const portrait = height > width;
  const content = scene.content;
  const seconds = frame / fps;
  const nodes = content.nodes ?? [
    { label: "OBSERVE", tamil: "பார்க்கும்", detail: "screen · data · result" },
    { label: "THINK", tamil: "யோசிக்கும்", detail: "plan · decide · check" },
    { label: "ACT", tamil: "செய்யும்", detail: "click · type · call" },
  ];
  const screenStates = content.screen ?? ["Reading…", "Planning…", "Acting…", "Checking…"];
  const rawStep = activeIndex(scene.cues, seconds);
  const step = Math.max(0, rawStep);
  const stepStart = scene.cues[Math.min(step, scene.cues.length - 1)]?.start ?? 0;
  const stepOn = seconds >= stepStart - 0.02;
  const cycle = Math.min(9, Math.max(1, Math.floor(seconds / 2.6) + 1));

  const W = portrait ? 900 : 940;
  const H = portrait ? 680 : 780;
  const cx = W / 2;
  const cy = H / 2 - (portrait ? 8 : 0);
  const R = portrait ? 218 : 254;
  const nodeSize = portrait ? 96 : 104;
  const nodeAngles = [-90, 150, 30];
  const nodePositions = nodeAngles.map((a) => polar(cx, cy, R, a));
  const dotAngle = -90 - ((seconds % 3.2) / 3.2) * 360;
  const dot = polar(cx, cy, R, dotAngle);
  const centerW = portrait ? 270 : 312;
  const centerH = portrait ? 190 : 214;

  return (
    <SceneCanvas scene={scene}>
      <SceneBackdrop variant="orbit" />

      <AbsoluteFill style={{ pointerEvents: "none" }}>
        <div
          style={{
            position: "absolute",
            left: portrait ? -20 : 40,
            top: portrait ? 250 : 300,
            fontFamily: FONT.sans,
            fontSize: portrait ? 240 : 330,
            fontWeight: 700,
            letterSpacing: "-0.07em",
            color: "rgba(245,245,245,0.022)",
            lineHeight: 1,
          }}
        >
          LOOP
        </div>
      </AbsoluteFill>

      <div
        style={{
          display: "flex",
          flexDirection: portrait ? "column" : "row",
          height: portrait ? "auto" : "100%",
          gap: portrait ? 6 : 46,
        }}
      >
        <div
          style={{
            width: portrait ? "100%" : W,
            height: portrait ? H : "100%",
            position: "relative",
            flexShrink: 0,
            alignSelf: "center",
          }}
        >
          <svg width={W} height={H} style={{ position: "absolute", inset: 0 }}>
            <circle cx={cx} cy={cy} r={R} fill="none" stroke={COLORS.line} strokeWidth={1} strokeDasharray="3 10" opacity={0.9} />
            <circle cx={cx} cy={cy} r={R + 34} fill="none" stroke={COLORS.line} strokeWidth={1} strokeDasharray="1 18" opacity={0.55} transform={`rotate(${frame * 0.25} ${cx} ${cy})`} />
            <circle
              cx={cx}
              cy={cy}
              r={R}
              fill="none"
              stroke={COLORS.accent}
              strokeWidth={2}
              strokeDasharray={`${Math.PI * 2 * R}`}
              strokeDashoffset={`${Math.PI * 2 * R * 0.58}`}
              opacity={0.28}
              strokeLinecap="round"
              transform={`rotate(${-90 + (seconds / 3.2) * 360} ${cx} ${cy})`}
            />
            {/* node connectors */}
            {nodePositions.map((p, i) => (
              <line
                key={i}
                x1={cx}
                y1={cy}
                x2={p.x}
                y2={p.y}
                stroke={COLORS.line}
                strokeWidth={1}
                opacity={0.38}
              />
            ))}
            <circle cx={dot.x} cy={dot.y} r={4.5} fill={COLORS.accent} />
            <circle cx={dot.x} cy={dot.y} r={11} fill="none" stroke={COLORS.accent} strokeWidth={1} opacity={0.4} />
          </svg>

          <div
            style={{
              position: "absolute",
              left: cx - centerW / 2,
              top: cy - centerH / 2,
              width: centerW,
              height: centerH,
              borderRadius: 18,
              border: `1px solid ${COLORS.line}`,
              background: `linear-gradient(180deg, ${COLORS.panel}, ${COLORS.surface})`,
              boxShadow: "0 30px 80px -40px #000",
              overflow: "hidden",
            }}
          >
            <div
              style={{
                height: 34,
                borderBottom: `1px solid ${COLORS.line}`,
                display: "flex",
                alignItems: "center",
                padding: "0 12px",
                gap: 7,
              }}
            >
              <span style={{ width: 5, height: 5, borderRadius: 99, background: COLORS.accent }} />
              <span style={{ fontFamily: FONT.mono, fontSize: 9, letterSpacing: "0.14em", color: COLORS.muted }}>
                AGENT RUN
              </span>
              <span style={{ marginLeft: "auto", fontFamily: FONT.mono, fontSize: 8, letterSpacing: "0.12em", color: COLORS.faint }}>
                CYCLE {String(cycle).padStart(2, "0")}
              </span>
            </div>
            <div style={{ padding: "15px 14px" }}>
              <div style={{ display: "flex", gap: 5, marginBottom: 12 }}>
                {[0, 1, 2].map((i) => (
                  <div
                    key={i}
                    style={{
                      height: 3,
                      flex: 1,
                      borderRadius: 99,
                      background: i <= Math.min(2, step) ? COLORS.accent : COLORS.line,
                      opacity: i <= Math.min(2, step) ? 1 : 0.6,
                    }}
                  />
                ))}
              </div>
              <div
                style={{
                  fontFamily: FONT.sans,
                  fontSize: portrait ? 15 : 16,
                  color: COLORS.ink,
                  lineHeight: 1.35,
                  minHeight: 42,
                }}
              >
                {screenStates[Math.min(step, screenStates.length - 1)]}
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: 12 }}>
                {[0.82, 0.62, 0.42].map((w, i) => (
                  <div
                    key={i}
                    style={{
                      height: 4,
                      width: `${w * 100}%`,
                      borderRadius: 99,
                      background: i === 0 ? COLORS.accentLine : COLORS.line,
                      opacity: 0.65,
                    }}
                  />
                ))}
              </div>
              <div
                style={{
                  marginTop: 10,
                  fontFamily: FONT.mono,
                  fontSize: 8,
                  letterSpacing: "0.1em",
                  color: COLORS.faint,
                }}
              >
                {stepOn ? "● LIVE" : "○ IDLE"} · {String(frame).padStart(5, "0")}
              </div>
            </div>
          </div>

          {nodes.map((node, i) => {
            const pos = nodePositions[i];
            const start = scene.cues[i]?.start ?? 0.8 + i * 1.2;
            const active = seconds >= start - 0.02 && (step === i || (step === 3 && i < 3));
            const activation = springIn(frame, fps, start, { damping: 15, stiffness: 180 });
            const since = Math.max(0, seconds - start);
            const ringP = active ? Math.max(0, 1 - since / 1.2) : 0;
            const Icon = NODE_ICONS[i] ?? Eye;
            return (
              <React.Fragment key={node.label}>
                <div
                  style={{
                    position: "absolute",
                    left: pos.x - nodeSize / 2,
                    top: pos.y - nodeSize / 2,
                    width: nodeSize,
                    height: nodeSize,
                    borderRadius: "50%",
                    background: active ? `linear-gradient(180deg, ${withAlpha(COLORS.accent, 0.18)}, ${COLORS.panel})` : COLORS.surface,
                    border: `1px solid ${active ? COLORS.accent : COLORS.line}`,
                    boxShadow: active ? `0 0 45px -10px ${COLORS.accent}88` : "0 18px 40px -30px #000",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    transform: `scale(${0.98 + activation * 0.04})`,
                  }}
                >
                  {ringP > 0 ? (
                    <span
                      style={{
                        position: "absolute",
                        inset: -2,
                        borderRadius: "50%",
                        border: `1px solid ${COLORS.accent}`,
                        opacity: ringP * 0.8,
                        transform: `scale(${1 + (1 - ringP) * 0.35})`,
                      }}
                    />
                  ) : null}
                  <Icon size={portrait ? 30 : 34} color={active ? COLORS.accent : COLORS.muted} strokeWidth={1.6} />
                </div>
                <div
                  style={{
                    position: "absolute",
                    left: pos.x - 130,
                    top: pos.y + nodeSize / 2 + 12,
                    width: 260,
                    textAlign: "center",
                  }}
                >
                  <div
                    style={{
                      fontFamily: FONT.mono,
                      fontSize: portrait ? 13 : 14,
                      letterSpacing: "0.16em",
                      color: active ? COLORS.ink : COLORS.faint,
                    }}
                  >
                    {node.label}
                  </div>
                  <div
                    style={{
                      fontFamily: FONT.sans,
                      fontSize: portrait ? 14 : 15,
                      color: active ? COLORS.accent2 : COLORS.muted,
                      marginTop: 3,
                    }}
                  >
                    {node.tamil}
                  </div>
                </div>
              </React.Fragment>
            );
          })}
        </div>

        <div style={{ flex: 1, alignSelf: "center", paddingTop: portrait ? 0 : 20 }}>
          <Eyebrow delay={0.1}>{content.eyebrow ?? "03 — THE LOOP"}</Eyebrow>
          <div style={{ marginTop: portrait ? 14 : 22 }}>
            <KineticHeadline
              delay={0.24}
              size={portrait ? 68 : 84}
              lineHeight={1.03}
              lines={[
                { parts: [{ text: content.title ?? "Observe. Think." }] },
                { parts: [{ text: content.accent ?? "Act. Repeat.", accent: true }] },
              ]}
            />
          </div>

          <TamilLine delay={0.7} size={portrait ? 22 : 24} maxWidth={640} style={{ marginTop: 20 }}>
            {content.subline}
          </TamilLine>

          <div style={{ marginTop: portrait ? 22 : 34, display: "flex", flexDirection: "column", gap: 4 }}>
            {nodes.map((node, i) => {
              const start = scene.cues[i]?.start ?? 0;
              const active = seconds >= start - 0.02;
              const p = riseIn(frame, fps, 1.1 + i * 0.15, 0.5);
              return (
                <div
                  key={node.label}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 14,
                    height: portrait ? 46 : 52,
                    opacity: p,
                    transform: `translateX(${(1 - p) * 18}px)`,
                    borderBottom: `1px solid ${COLORS.line}55`,
                  }}
                >
                  <span
                    style={{
                      width: 22,
                      fontFamily: FONT.mono,
                      fontSize: 10,
                      letterSpacing: "0.1em",
                      color: active ? COLORS.accent : COLORS.faint,
                    }}
                  >
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <span
                    style={{
                      fontFamily: FONT.mono,
                      fontSize: portrait ? 12 : 13,
                      letterSpacing: "0.13em",
                      color: active ? COLORS.ink : COLORS.muted,
                      width: portrait ? 110 : 130,
                    }}
                  >
                    {node.label}
                  </span>
                  <span
                    style={{
                      fontFamily: FONT.sans,
                      fontSize: portrait ? 14 : 15,
                      color: active ? COLORS.accent2 : COLORS.faint,
                      flex: 1,
                    }}
                  >
                    {node.detail}
                  </span>
                  <span
                    style={{
                      width: 5,
                      height: 5,
                      borderRadius: 99,
                      background: active ? COLORS.accent : COLORS.line,
                      boxShadow: active ? `0 0 0 3px ${COLORS.accent}22` : undefined,
                    }}
                  />
                </div>
              );
            })}

            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                marginTop: 14,
                opacity: riseIn(frame, fps, scene.cues[3]?.start ?? 5.5, 0.5),
              }}
            >
              <RefreshCw size={13} color={COLORS.accent} strokeWidth={2} />
              <MonoLabel size={11} color={COLORS.accent}>
                REPEAT · UNTIL THE GOAL IS DONE
              </MonoLabel>
              <span style={{ marginLeft: "auto", fontFamily: FONT.mono, fontSize: 11, color: COLORS.faint }}>
                CYCLE {String(cycle).padStart(2, "0")}
              </span>
            </div>
          </div>
        </div>
      </div>
    </SceneCanvas>
  );
}
