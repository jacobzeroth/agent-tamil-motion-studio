import React from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import { BrainCircuit, ShieldCheck, Wrench } from "lucide-react";
import type { TimelineScene } from "../../shared/types";
import { COLORS, FONT , withAlpha } from "../theme";
import { riseIn, springIn } from "../lib/anim";
import { Eyebrow, KineticHeadline, MonoLabel, TamilLine } from "../components/Text";
import { SceneBackdrop, SceneCanvas } from "../components/SceneCanvas";

const ICONS = [BrainCircuit, Wrench, ShieldCheck];

export function SceneSummary({ scene }: { scene: TimelineScene }) {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const portrait = height > width;
  const content = scene.content;
  const seconds = frame / fps;
  const pillars = content.pillars ?? [
    { label: "MEMORY", tamil: "நினைவு", detail: "முன்பு என்ன நடந்தது" },
    { label: "TOOLS", tamil: "கருவிகள்", detail: "உலகில் என்ன செய்யலாம்" },
    { label: "GUARDRAILS", tamil: "எல்லைகள்", detail: "எங்கே நிற்க வேண்டும்" },
  ];
  const cueStarts = scene.cues.map((c) => c.start);
  const allCue = cueStarts[3] ?? 5;
  const allP = springIn(frame, fps, allCue, { damping: 24, stiffness: 100 });
  const formula = typeof content.formula === "string" ? content.formula : "MODEL + MEMORY + TOOLS + GUARDRAILS";

  const cardW = portrait ? 936 : 520;
  const cardH = portrait ? 196 : 304;

  return (
    <SceneCanvas scene={scene}>
      <SceneBackdrop variant="grid" />

      <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 24 }}>
        <div>
          <Eyebrow delay={0.08}>{content.eyebrow ?? "09 — ANATOMY"}</Eyebrow>
          <div style={{ marginTop: 14 }}>
            <KineticHeadline
              delay={0.2}
              size={portrait ? 48 : 54}
              lineHeight={1.22}
              lines={[{ parts: [{ text: content.title ?? "ஒரு AI Agent-ன் மூன்று பாகங்கள்." }] }]}
            />
          </div>
        </div>
        {!portrait ? (
          <div style={{ textAlign: "right", opacity: riseIn(frame, fps, 0.5, 0.6) }}>
            <MonoLabel size={10} color={COLORS.faint}>
              THE ANATOMY
            </MonoLabel>
            <div style={{ marginTop: 9, height: 1, width: 220, background: COLORS.line, marginLeft: "auto" }} />
          </div>
        ) : null}
      </div>

      <div
        style={{
          marginTop: portrait ? 28 : 34,
          display: "flex",
          flexDirection: portrait ? "column" : "row",
          gap: portrait ? 12 : 36,
          justifyContent: "center",
        }}
      >
        {pillars.map((pillar, i) => {
          const Icon = ICONS[i % ICONS.length];
          const start = cueStarts[i] ?? 0.5 + i * 1.4;
          const active = seconds >= start - 0.04;
          const p = riseIn(frame, fps, 0.35 + i * 0.1, 0.55);
          const lift = active ? 4 : 0;
          const glow = active ? Math.max(0, 1 - Math.max(0, seconds - start) / 1.6) : 0;
          return (
            <div
              key={pillar.label}
              style={{
                width: cardW,
                height: cardH,
                borderRadius: 22,
                border: `1px solid ${active ? COLORS.accentLine : COLORS.line}`,
                background: active
                  ? `linear-gradient(180deg, ${withAlpha(COLORS.accent, 0.09)}, ${COLORS.panel} 72%)`
                  : "linear-gradient(180deg, #181F1B, #141A17)",
                padding: portrait ? "22px 26px" : "26px 28px",
                opacity: p,
                transform: `translateY(${(1 - p) * 26 - lift}px)`,
                display: "flex",
                flexDirection: portrait ? "row" : "column",
                alignItems: portrait ? "center" : "stretch",
                gap: portrait ? 24 : 0,
                boxShadow: active ? `0 30px 80px -52px ${COLORS.accent}cc` : "0 24px 60px -46px #000",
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
              <div
                style={{
                  position: "absolute",
                  inset: 0,
                  background: `radial-gradient(300px 180px at 10% 0%, ${withAlpha(COLORS.accent, glow * 0.14)}, transparent 70%)`,
                  pointerEvents: "none",
                }}
              />
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <span style={{ fontFamily: FONT.mono, fontSize: 11, letterSpacing: "0.18em", color: active ? COLORS.accent : COLORS.faint }}>
                  {String(i + 1).padStart(2, "0")}
                </span>
                <div
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: 12,
                    border: `1px solid ${active ? COLORS.accentLine : COLORS.line}`,
                    background: active ? COLORS.accentSoft : "rgba(255,255,255,0.02)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Icon size={21} color={active ? COLORS.accent : COLORS.muted} strokeWidth={1.7} />
                </div>
              </div>

              <div style={{ marginTop: portrait ? 0 : 34, flex: 1 }}>
                <div style={{ fontFamily: FONT.mono, fontSize: portrait ? 22 : 25, letterSpacing: "0.12em", color: active ? COLORS.ink : COLORS.dim }}>
                  {pillar.label}
                </div>
                <div style={{ fontFamily: FONT.sans, fontSize: portrait ? 21 : 23, color: active ? COLORS.accent2 : COLORS.muted, marginTop: 8 }}>
                  {pillar.tamil}
                </div>
                <div style={{ fontFamily: FONT.sans, fontSize: portrait ? 15 : 16, lineHeight: 1.4, color: COLORS.faint, marginTop: portrait ? 5 : 16 }}>
                  {pillar.detail}
                </div>
              </div>

              {!portrait ? (
                <div style={{ display: "flex", alignItems: "center", gap: 8, paddingTop: 14, borderTop: `1px solid ${COLORS.line}` }}>
                  <span style={{ width: 5, height: 5, borderRadius: 99, background: active ? COLORS.accent : COLORS.line }} />
                  <span style={{ fontFamily: FONT.mono, fontSize: 9, letterSpacing: "0.1em", color: active ? COLORS.accent : COLORS.faint }}>
                    {active ? "ACTIVE" : "STANDBY"}
                  </span>
                </div>
              ) : null}
            </div>
          );
        })}
      </div>

      <div
        style={{
          position: "relative",
          marginTop: portrait ? 22 : 30,
          height: portrait ? 112 : 92,
          borderRadius: 14,
          border: `1px solid ${allP > 0.02 ? COLORS.accentLine : COLORS.line}`,
          background: `linear-gradient(90deg, ${withAlpha(COLORS.accent, 0.07)}, ${withAlpha(COLORS.panel, 0.8)})`,
          opacity: allP,
          transform: `translateY(${(1 - allP) * 16}px)`,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: portrait ? 10 : 24,
          padding: "0 20px",
          overflow: "hidden",
        }}
      >
        <div style={{ position: "absolute", left: 18, top: 8, fontFamily: FONT.mono, fontSize: 8, letterSpacing: "0.16em", color: COLORS.faint }}>
          THE WHOLE SYSTEM
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: portrait ? 6 : 12, flexWrap: "wrap", justifyContent: "center" }}>
          {formula.split("+").map((part, i) => (
            <React.Fragment key={part}>
              {i > 0 ? <span style={{ fontFamily: FONT.mono, fontSize: portrait ? 12 : 15, color: COLORS.accent }}>+</span> : null}
              <span
                style={{
                  fontFamily: FONT.mono,
                  fontSize: portrait ? 10 : 14,
                  letterSpacing: "0.1em",
                  color: i === 0 ? COLORS.muted : COLORS.ink,
                  padding: portrait ? "5px 7px" : "7px 11px",
                  borderRadius: 5,
                  border: `1px solid ${COLORS.line}`,
                  background: "rgba(0,0,0,0.14)",
                }}
              >
                {part.trim()}
              </span>
            </React.Fragment>
          ))}
          <span style={{ fontFamily: FONT.mono, fontSize: portrait ? 12 : 15, color: COLORS.accent, marginLeft: 6 }}>=</span>
          <span
            style={{
              fontFamily: FONT.mono,
              fontSize: portrait ? 11 : 14,
              letterSpacing: "0.14em",
              color: COLORS.accentInk,
              background: COLORS.accent,
              padding: portrait ? "6px 9px" : "8px 12px",
              borderRadius: 5,
            }}
          >
            AGENT
          </span>
        </div>
      </div>

      <div style={{ position: "absolute", right: 0, bottom: 0, opacity: riseIn(frame, fps, allCue + 0.3, 0.5) }}>
        {!portrait ? (
          <MonoLabel size={10} color={COLORS.faint}>
            MEMORY · TOOLS · GUARDRAILS
          </MonoLabel>
        ) : null}
      </div>
    </SceneCanvas>
  );
}
