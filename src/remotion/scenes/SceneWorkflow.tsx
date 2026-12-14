import React from "react";
import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { Check, CircleDot, Search } from "lucide-react";
import type { TimelineScene } from "../../shared/types";
import { COLORS, FONT , withAlpha } from "../theme";
import { riseIn, springIn } from "../lib/anim";
import { Eyebrow, KineticHeadline, MonoLabel, TamilLine } from "../components/Text";
import { BrowserWindow, Pill } from "../components/UI";
import { SceneBackdrop, SceneCanvas } from "../components/SceneCanvas";

export function SceneWorkflow({ scene }: { scene: TimelineScene }) {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const portrait = height > width;
  const content = scene.content;
  const seconds = frame / fps;
  const steps = content.steps ?? [
    { label: "UNDERSTAND", tamil: "goal-ஐ பிரிக்கும்" },
    { label: "PLAN", tamil: "steps போடும்" },
    { label: "BROWSE", tamil: "browser திறக்கும்" },
    { label: "COMPARE", tamil: "option பார்க்கும்" },
    { label: "DECIDE", tamil: "சரியானதை தேர்ந்தெடுக்கும்" },
  ];
  const cueStarts = scene.cues.map((c) => c.start);
  const activeStep = Math.max(
    -1,
    cueStarts.reduce((acc, start, i) => (seconds >= start - 0.03 ? i : acc), -1),
  );
  const browseCue = cueStarts[2] ?? 2.4;
  const planVisible = seconds < browseCue + 0.35;
  const planFade = interpolate(seconds, [browseCue, browseCue + 0.35], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const browserP = springIn(frame, fps, browseCue, { damping: 25, stiffness: 110 });
  const browserFade = interpolate(seconds, [browseCue, browseCue + 0.35], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const activeRow = activeStep >= 3 ? 0 : -1;
  const rows = content.browser?.rows ?? [
    { airline: "IndiGo", price: "₹18,420", time: "08:40 — 11:55" },
    { airline: "AirAsia", price: "₹19,850", time: "13:10 — 16:25" },
    { airline: "Singapore Airlines", price: "₹24,900", time: "21:05 — 00:20" },
  ];

  const stepW = portrait ? 305 : 320;

  return (
    <SceneCanvas scene={scene}>
      <SceneBackdrop variant="grid" />

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 30 }}>
        <div>
          <Eyebrow delay={0.08}>{content.eyebrow ?? "05 — WORKFLOW"}</Eyebrow>
          <div style={{ marginTop: 14 }}>
            <KineticHeadline
              delay={0.2}
              size={portrait ? 54 : 60}
              lineHeight={1.16}
              lines={[{ parts: [{ text: content.title ?? "Goal இருந்தா, plan வரும்." }] }]}
            />
          </div>
          <TamilLine delay={0.45} size={portrait ? 20 : 22} style={{ marginTop: 10 }}>
            {content.subline}
          </TamilLine>
        </div>
        {!portrait ? (
          <div style={{ opacity: riseIn(frame, fps, 0.4, 0.55) }}>
            <div style={{ fontFamily: FONT.mono, fontSize: 10, letterSpacing: "0.16em", color: COLORS.faint, textTransform: "uppercase", marginBottom: 8, textAlign: "right" }}>
              GOAL
            </div>
            <Pill icon={<CircleDot size={12} strokeWidth={2} />} accent>
              {content.goal ?? "Book the cheapest flight"}
            </Pill>
          </div>
        ) : null}
      </div>

      {portrait ? (
        <div style={{ marginTop: 18 }}>
          <Pill icon={<CircleDot size={12} strokeWidth={2} />} accent style={{ fontSize: 10 }}>
            {content.goal ?? "Book the cheapest flight"}
          </Pill>
        </div>
      ) : null}

      <div
        style={{
          marginTop: portrait ? 30 : 34,
          display: "flex",
          flexWrap: portrait ? "wrap" : "nowrap",
          gap: portrait ? 10 : 12,
          position: "relative",
        }}
      >
        {!portrait ? (
          <div
            style={{
              position: "absolute",
              left: 20,
              right: 20,
              top: 0,
              height: 1,
              background: COLORS.line,
            }}
          >
            <div
              style={{
                height: 1,
                width: `${Math.max(0, ((activeStep + 1) / steps.length) * 100)}%`,
                background: COLORS.accent,
                transition: "none",
              }}
            />
          </div>
        ) : null}

        {steps.map((step, i) => {
          const active = seconds >= (cueStarts[i] ?? 0) - 0.03;
          const p = riseIn(frame, fps, 0.32 + i * 0.08, 0.45);
          return (
            <div
              key={step.label}
              style={{
                width: portrait ? (i < 3 ? stepW : 463) : undefined,
                flex: portrait ? "0 0 auto" : 1,
                paddingTop: portrait ? 0 : 14,
                position: "relative",
              }}
            >
              {!portrait ? (
                <div
                  style={{
                    position: "absolute",
                    top: -2,
                    left: "50%",
                    width: 7,
                    height: 7,
                    borderRadius: 99,
                    background: active ? COLORS.accent : COLORS.bg,
                    border: `1px solid ${active ? COLORS.accent : COLORS.line}`,
                    transform: "translateX(-50%)",
                    boxShadow: active ? `0 0 0 4px ${COLORS.accent}18` : undefined,
                  }}
                />
              ) : null}
              <div
                style={{
                  borderRadius: 14,
                  border: `1px solid ${active ? COLORS.accentLine : COLORS.line}`,
                  background: active ? `${withAlpha(COLORS.accent, 0.06)}` : COLORS.surface,
                  padding: portrait ? "14px 14px 12px" : "16px 16px 14px",
                  height: portrait ? 96 : 118,
                  opacity: p,
                  transform: `translateY(${(1 - p) * 16}px)`,
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                  <span style={{ fontFamily: FONT.mono, fontSize: 10, letterSpacing: "0.14em", color: active ? COLORS.accent : COLORS.faint }}>
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  {active && i <= Math.max(0, activeStep) ? (
                    <Check size={12} color={COLORS.accent} strokeWidth={2.6} />
                  ) : (
                    <span style={{ width: 5, height: 5, borderRadius: 99, background: COLORS.line }} />
                  )}
                </div>
                <div>
                  <div style={{ fontFamily: FONT.mono, fontSize: portrait ? 11 : 12, letterSpacing: "0.1em", color: active ? COLORS.ink : COLORS.dim, whiteSpace: "nowrap" }}>
                    {step.label}
                  </div>
                  <div style={{ fontFamily: FONT.sans, fontSize: portrait ? 12 : 13, lineHeight: 1.35, color: active ? COLORS.muted : COLORS.faint, marginTop: 4 }}>
                    {step.tamil}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div
        style={{
          position: "relative",
          marginTop: portrait ? 28 : 26,
          height: portrait ? 430 : 402,
        }}
      >
        {/* planning state */}
        <div
          style={{
            position: "absolute",
            inset: 0,
            opacity: planFade,
            display: planVisible ? "flex" : "none",
            alignItems: portrait ? "center" : "stretch",
          }}
        >
          <div
            style={{
              width: portrait ? "100%" : 1180,
              height: portrait ? "auto" : "100%",
              margin: "0 auto",
              borderRadius: 20,
              border: `1px solid ${COLORS.line}`,
              background: `linear-gradient(180deg, ${COLORS.panel}, ${COLORS.surface})`,
              overflow: "hidden",
            }}
          >
            <div style={{ height: 48, borderBottom: `1px solid ${COLORS.line}`, display: "flex", alignItems: "center", padding: "0 20px", gap: 10 }}>
              <Search size={14} color={COLORS.accent} strokeWidth={1.9} />
              <span style={{ fontFamily: FONT.mono, fontSize: 11, letterSpacing: "0.16em", color: COLORS.muted }}>
                PLAN · BEFORE A SINGLE CLICK
              </span>
              <span style={{ marginLeft: "auto", fontFamily: FONT.mono, fontSize: 10, color: COLORS.faint }}>
                {Math.max(0, Math.min(3, activeStep + 1))} / 5
              </span>
            </div>
            <div style={{ padding: "20px 24px", display: "flex", flexDirection: "column", gap: 10 }}>
              {[
                "Search flights: Chennai → Singapore",
                "Compare price and duration",
                "Book the cheapest option (needs approval)",
              ].map((line, i) => {
                const p = riseIn(frame, fps, (cueStarts[0] ?? 0.4) + 0.25 + i * 0.22, 0.4);
                const done = activeStep >= 1 || (activeStep === 0 && i === 0);
                return (
                  <div
                    key={line}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 13,
                      height: portrait ? 58 : 62,
                      padding: "0 16px",
                      borderRadius: 10,
                      border: `1px solid ${activeStep >= 1 && i <= 1 ? COLORS.accentLine : COLORS.line}`,
                      background: activeStep >= 1 && i <= 1 ? `${withAlpha(COLORS.accent, 0.05)}` : COLORS.surface,
                      opacity: p,
                      transform: `translateY(${(1 - p) * 8}px)`,
                    }}
                  >
                    <span
                      style={{
                        width: 22,
                        height: 22,
                        borderRadius: 99,
                        border: `1px solid ${done ? COLORS.accent : COLORS.line}`,
                        background: done ? COLORS.accent : "transparent",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        fontFamily: FONT.mono,
                        fontSize: 9,
                        color: done ? COLORS.accentInk : COLORS.faint,
                      }}
                    >
                      {done ? <Check size={11} strokeWidth={3} /> : i + 1}
                    </span>
                    <span style={{ fontFamily: FONT.sans, fontSize: portrait ? 14 : 16, color: COLORS.ink }}>{line}</span>
                    <span style={{ marginLeft: "auto", fontFamily: FONT.mono, fontSize: 9, letterSpacing: "0.1em", color: COLORS.faint }}>
                      {done ? "READY" : "PENDING"}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* browser state */}
        <div
          style={{
            position: "absolute",
            inset: 0,
            opacity: browserFade,
            display: !planVisible || browserFade > 0 ? "block" : "none",
            transform: `translateY(${(1 - browserP) * 18}px) scale(${0.98 + browserP * 0.02})`,
            transformOrigin: "50% 0%",
          }}
        >
          <div style={{ width: portrait ? "100%" : 1200, margin: "0 auto" }}>
            <BrowserWindow
              query={content.browser?.query ?? "cheapest flight Chennai to Singapore"}
              rows={rows}
              width={portrait ? 936 : 1200}
              delay={browseCue}
              activeRow={activeRow}
              showTags={activeStep >= 4}
              queryStart={0.1}
              compact
            />
          </div>
        </div>
      </div>
    </SceneCanvas>
  );
}
