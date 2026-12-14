import React from "react";
import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { ArrowRight, Check, MessageSquare, MousePointer2, Sparkles } from "lucide-react";
import type { TimelineScene } from "../../shared/types";
import { COLORS, FONT , withAlpha } from "../theme";
import { riseIn, springIn } from "../lib/anim";
import { Eyebrow, KineticHeadline, MonoLabel } from "../components/Text";
import { SceneBackdrop, SceneCanvas } from "../components/SceneCanvas";

export function SceneCompare({ scene }: { scene: TimelineScene }) {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const portrait = height > width;
  const content = scene.content;
  const seconds = frame / fps;
  const leftCue = scene.cues[0]?.start ?? 0.3;
  const rightCue = scene.cues[1]?.start ?? 3;
  const leftActive = seconds >= leftCue;
  const rightActive = seconds >= rightCue;
  const verdictP = riseIn(frame, fps, rightCue + 1.2, 0.65);

  const left = content.left ?? {
    label: "CHATBOT",
    tamil: "சொல்லும்.",
    query: "Book a cheap flight",
    reply: ["Here are 6 steps…", "Compare prices.", "Choose a date."],
    footer: "You do the work",
  };
  const right = content.right ?? {
    label: "AGENT",
    tamil: "செய்யும்.",
    goal: "Book a cheap flight",
    steps: ["Search", "Compare", "Book"],
    footer: "It does the work",
  };

  const panelH = portrait ? 420 : 500;
  const bigSize = portrait ? 48 : 62;

  const panelBase: React.CSSProperties = {
    borderRadius: 24,
    border: `1px solid ${COLORS.line}`,
    position: "relative",
    overflow: "hidden",
    padding: portrait ? 26 : 30,
  };

  return (
    <SceneCanvas scene={scene}>
      <SceneBackdrop variant="split" />

      <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 30 }}>
        <div>
          <Eyebrow delay={0.1}>{content.eyebrow ?? "04 — CHATBOT vs AGENT"}</Eyebrow>
          <div style={{ marginTop: 16 }}>
            <KineticHeadline
              delay={0.22}
              size={portrait ? 56 : 64}
              lineHeight={1.08}
              lines={[{ parts: [{ text: content.title ?? "Answer இல்ல. Action." }] }]}
            />
          </div>
        </div>
        {!portrait ? (
          <div style={{ textAlign: "right", opacity: riseIn(frame, fps, 0.6, 0.6) }}>
            <MonoLabel size={11} color={COLORS.faint}>
              SAME INPUT / DIFFERENT OUTCOME
            </MonoLabel>
            <div style={{ marginTop: 10, height: 1, width: 280, background: COLORS.line }} />
          </div>
        ) : null}
      </div>

      <div
        style={{
          marginTop: portrait ? 34 : 38,
          display: "flex",
          flexDirection: portrait ? "column" : "row",
          gap: portrait ? 18 : 84,
          alignItems: "stretch",
        }}
      >
        {/* CHATBOT */}
        <div
          style={{
            ...panelBase,
            flex: 1,
            height: panelH,
            background: `linear-gradient(180deg, ${COLORS.panel}, ${COLORS.surface})`,
            opacity: interpolate(seconds, [rightCue + 0.2, rightCue + 0.9], [1, 0.56], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            }),
            outline: leftActive && !rightActive ? `1px solid ${COLORS.line}` : undefined,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <MessageSquare size={16} color={COLORS.muted} strokeWidth={1.7} />
              <span style={{ fontFamily: FONT.mono, fontSize: 12, letterSpacing: "0.18em", color: COLORS.muted }}>
                {left.label}
              </span>
            </div>
            <span
              style={{
                padding: "5px 9px",
                borderRadius: 5,
                border: `1px solid ${COLORS.line}`,
                fontFamily: FONT.mono,
                fontSize: 9,
                letterSpacing: "0.12em",
                color: COLORS.faint,
              }}
            >
              TEXT ONLY
            </span>
          </div>

          <div
            style={{
              marginTop: portrait ? 14 : 20,
              fontFamily: FONT.sans,
              fontSize: bigSize,
              fontWeight: 600,
              letterSpacing: "-0.04em",
              color: COLORS.dim,
              lineHeight: 1.1,
            }}
          >
            {left.tamil}
          </div>

          <div style={{ marginTop: portrait ? 16 : 24, display: "flex", flexDirection: "column", gap: 10 }}>
            <div style={{ alignSelf: "flex-end", maxWidth: "80%" }}>
              <div
                style={{
                  borderRadius: "14px 14px 3px 14px",
                  border: `1px solid ${COLORS.line}`,
                  background: COLORS.surface,
                  padding: "11px 14px",
                  fontFamily: FONT.sans,
                  fontSize: portrait ? 14 : 16,
                  color: COLORS.ink,
                }}
              >
                {left.query}
              </div>
            </div>
            <div
              style={{
                maxWidth: "92%",
                borderRadius: "14px 14px 14px 3px",
                border: `1px solid ${COLORS.line}`,
                background: "#141A17",
                padding: "12px 14px",
                display: "flex",
                flexDirection: "column",
                gap: 6,
              }}
            >
              {(left.reply ?? []).slice(0, portrait ? 2 : 3).map((line, i) => (
                <div
                  key={line}
                  style={{
                    fontFamily: FONT.sans,
                    fontSize: portrait ? 13 : 14,
                    color: i === 0 ? COLORS.dim : COLORS.faint,
                    opacity: riseIn(frame, fps, leftCue + 0.45 + i * 0.15, 0.35),
                  }}
                >
                  {line}
                </div>
              ))}
            </div>
          </div>

          <div
            style={{
              position: "absolute",
              left: portrait ? 26 : 30,
              right: portrait ? 26 : 30,
              bottom: 22,
              display: "flex",
              alignItems: "center",
              gap: 8,
              paddingTop: 12,
              borderTop: `1px dashed ${COLORS.line}`,
            }}
          >
            <MousePointer2 size={12} color={COLORS.muted} strokeWidth={1.8} />
            <span style={{ fontFamily: FONT.mono, fontSize: 10, letterSpacing: "0.1em", color: COLORS.faint, textTransform: "uppercase" }}>
              {left.footer}
            </span>
          </div>
        </div>

        {!portrait ? (
          <div
            style={{
              position: "absolute",
              left: "50%",
              top: 0,
              bottom: 0,
              width: 1,
              background: `linear-gradient(180deg, transparent, ${COLORS.line}, transparent)`,
              transform: "translateX(-42px)",
            }}
          >
            <div
              style={{
                position: "absolute",
                top: "42%",
                left: -26,
                width: 53,
                height: 53,
                borderRadius: 99,
                background: COLORS.bg,
                border: `1px solid ${COLORS.line}`,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontFamily: FONT.mono,
                fontSize: 10,
                letterSpacing: "0.1em",
                color: COLORS.faint,
              }}
            >
              VS
            </div>
          </div>
        ) : null}

        {/* AGENT */}
        <div
          style={{
            ...panelBase,
            flex: 1,
            height: panelH,
            background: rightActive
              ? `linear-gradient(180deg, ${withAlpha(COLORS.accent, 0.12)}, ${COLORS.panel} 62%)`
              : `linear-gradient(180deg, ${COLORS.panel}, ${COLORS.surface})`,
            borderColor: rightActive ? COLORS.accentLine : COLORS.line,
            boxShadow: rightActive ? `0 40px 100px -60px ${COLORS.accent}aa` : "none",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <Sparkles size={16} color={COLORS.accent} strokeWidth={1.7} />
              <span style={{ fontFamily: FONT.mono, fontSize: 12, letterSpacing: "0.18em", color: COLORS.accent }}>
                {right.label}
              </span>
            </div>
            <span
              style={{
                padding: "5px 9px",
                borderRadius: 5,
                border: `1px solid ${COLORS.accentLine}`,
                background: COLORS.accentSoft,
                fontFamily: FONT.mono,
                fontSize: 9,
                letterSpacing: "0.12em",
                color: COLORS.accent,
              }}
            >
              ACTS
            </span>
          </div>

          <div
            style={{
              marginTop: portrait ? 14 : 20,
              fontFamily: FONT.sans,
              fontSize: bigSize,
              fontWeight: 600,
              letterSpacing: "-0.04em",
              color: COLORS.ink,
              lineHeight: 1.1,
            }}
          >
            {right.tamil}
          </div>

          <div
            style={{
              marginTop: portrait ? 14 : 22,
              display: "flex",
              alignItems: "center",
              gap: 10,
              padding: "10px 13px",
              borderRadius: 9,
              border: `1px solid ${COLORS.accentLine}`,
              background: `${withAlpha(COLORS.accent, 0.07)}`,
              opacity: riseIn(frame, fps, rightCue + 0.2, 0.45),
              maxWidth: "100%",
            }}
          >
            <span style={{ width: 5, height: 5, borderRadius: 99, background: COLORS.accent }} />
            <span style={{ fontFamily: FONT.sans, fontSize: portrait ? 13 : 14, color: COLORS.ink, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
              {right.goal}
            </span>
          </div>

          <div style={{ marginTop: portrait ? 16 : 22, display: "flex", alignItems: "center", gap: 8 }}>
            {(right.steps ?? []).map((step, i) => {
              const on = rightActive && seconds >= rightCue + 0.25 + i * 0.28;
              return (
                <React.Fragment key={step}>
                  {i > 0 ? <div style={{ flex: 1, height: 1, background: on ? COLORS.accentLine : COLORS.line }} /> : null}
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 6,
                      opacity: on ? 1 : 0.35,
                      transform: `translateY(${on ? 0 : 4}px)`,
                    }}
                  >
                    <div
                      style={{
                        width: 18,
                        height: 18,
                        borderRadius: 99,
                        border: `1px solid ${on ? COLORS.accent : COLORS.line}`,
                        background: on ? COLORS.accent : "transparent",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        fontFamily: FONT.mono,
                        fontSize: 8,
                        color: on ? COLORS.accentInk : COLORS.faint,
                      }}
                    >
                      {on ? <Check size={10} strokeWidth={3} /> : i + 1}
                    </div>
                    <span style={{ fontFamily: FONT.mono, fontSize: portrait ? 9 : 10, letterSpacing: "0.08em", color: on ? COLORS.ink : COLORS.faint, textTransform: "uppercase" }}>
                      {step}
                    </span>
                  </div>
                </React.Fragment>
              );
            })}
          </div>

          <div
            style={{
              marginTop: portrait ? 14 : 20,
              borderRadius: 10,
              border: `1px solid ${COLORS.line}`,
              background: COLORS.surface,
              padding: "12px 14px",
              display: "flex",
              alignItems: "center",
              gap: 10,
              opacity: riseIn(frame, fps, rightCue + 1.15, 0.5),
            }}
          >
            <span
              style={{
                width: 26,
                height: 26,
                borderRadius: 99,
                background: COLORS.accentSoft,
                border: `1px solid ${COLORS.accentLine}`,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Check size={13} color={COLORS.accent} strokeWidth={3} />
            </span>
            <div>
              <div style={{ fontFamily: FONT.mono, fontSize: 9, letterSpacing: "0.14em", color: COLORS.accent }}>
                BOOKED
              </div>
              <div style={{ fontFamily: FONT.sans, fontSize: portrait ? 12 : 13, color: COLORS.muted, marginTop: 2 }}>
                Chennai → Singapore · ₹18,420
              </div>
            </div>
            <span style={{ marginLeft: "auto", fontFamily: FONT.mono, fontSize: 10, color: COLORS.faint }}>
              AT-4821
            </span>
          </div>

          <div
            style={{
              position: "absolute",
              left: portrait ? 26 : 30,
              right: portrait ? 26 : 30,
              bottom: 22,
              display: "flex",
              alignItems: "center",
              gap: 8,
              paddingTop: 12,
              borderTop: `1px dashed ${COLORS.line}`,
            }}
          >
            <Sparkles size={12} color={COLORS.accent} strokeWidth={1.8} />
            <span style={{ fontFamily: FONT.mono, fontSize: 10, letterSpacing: "0.1em", color: COLORS.accent, textTransform: "uppercase" }}>
              {right.footer}
            </span>
          </div>
        </div>
      </div>

      {!portrait ? (
        <div
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            bottom: 0,
            display: "flex",
            alignItems: "center",
            gap: 16,
            opacity: verdictP,
            transform: `translateY(${(1 - verdictP) * 12}px)`,
          }}
        >
          <span style={{ fontFamily: FONT.mono, fontSize: 12, letterSpacing: "0.2em", color: COLORS.faint }}>
            ANSWER
          </span>
          <div style={{ flex: 1, height: 1, background: `linear-gradient(90deg, ${COLORS.line}, ${COLORS.accentLine})` }} />
          <ArrowRight size={14} color={COLORS.accent} strokeWidth={2} />
          <span style={{ fontFamily: FONT.mono, fontSize: 12, letterSpacing: "0.2em", color: COLORS.accent }}>
            ACTION
          </span>
          <span style={{ fontFamily: FONT.mono, fontSize: 11, letterSpacing: "0.06em", color: COLORS.faint }}>
            {content.verdict ?? ""}
          </span>
        </div>
      ) : null}
    </SceneCanvas>
  );
}
