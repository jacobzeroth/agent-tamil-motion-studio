import React from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import { Pause, ShieldCheck } from "lucide-react";
import type { TimelineScene } from "../../shared/types";
import { COLORS, FONT } from "../theme";
import { riseIn, springIn } from "../lib/anim";
import { Eyebrow, KineticHeadline, MaskLine, MonoLabel, TamilLine } from "../components/Text";
import { ApprovalCard } from "../components/UI";
import { SceneBackdrop, SceneCanvas } from "../components/SceneCanvas";

export function SceneMechanics({ scene }: { scene: TimelineScene }) {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const portrait = height > width;
  const content = scene.content;
  const seconds = frame / fps;
  const c0 = scene.cues[0]?.start ?? 0.2;
  const c1 = scene.cues[1]?.start ?? 1.9;
  const c2 = scene.cues[2]?.start ?? 3.1;
  const c3 = scene.cues[3]?.start ?? 4.2;
  const paused = seconds >= c1 - 0.05;
  const cardP = springIn(frame, fps, c2, { damping: 22, stiffness: 110 });
  const notesP = riseIn(frame, fps, c3, 0.55);
  const arcStop = Math.min(1, Math.max(0, (seconds - c0) / Math.max(0.1, c1 - c0)));

  const notes = content.notes ?? ["Every step is visible", "You approve risky actions", "It stops when it should"];

  return (
    <SceneCanvas scene={scene}>
      <SceneBackdrop variant="spotlight" />

      {/* loop diagram behind the statement */}
      <div
        style={{
          position: "absolute",
          left: portrait ? 130 : 20,
          top: portrait ? 270 : 100,
          width: portrait ? 680 : 620,
          height: portrait ? 680 : 620,
          opacity: 0.34,
          pointerEvents: "none",
        }}
      >
        <svg width="100%" height="100%" viewBox="0 0 620 620">
          <circle cx="310" cy="310" r="238" fill="none" stroke={COLORS.line} strokeWidth={1} strokeDasharray="2 12" />
          <circle
            cx="310"
            cy="310"
            r="238"
            fill="none"
            stroke={COLORS.accent}
            strokeWidth={2}
            strokeDasharray={2 * Math.PI * 238}
            strokeDashoffset={2 * Math.PI * 238 * (1 - arcStop * 0.82)}
            transform="rotate(-90 310 310)"
            opacity={0.65}
            strokeLinecap="round"
          />
          {[0, 120, 240].map((deg) => {
            const rad = (deg * Math.PI) / 180;
            return (
              <circle
                key={deg}
                cx={310 + 238 * Math.cos(rad)}
                cy={310 + 238 * Math.sin(rad)}
                r={5}
                fill={COLORS.accent}
                opacity={0.5}
              />
            );
          })}
          {paused ? (
            <g>
              <rect x="298" y="46" width="24" height="24" rx="6" fill="#141A17" stroke={COLORS.warn} />
              <rect x="305" y="52" width="3" height="12" fill={COLORS.warn} />
              <rect x="312" y="52" width="3" height="12" fill={COLORS.warn} />
            </g>
          ) : null}
        </svg>
      </div>

      <div
        style={{
          display: "flex",
          flexDirection: portrait ? "column" : "row",
          height: portrait ? "auto" : "100%",
          gap: portrait ? 34 : 70,
          alignItems: portrait ? "stretch" : "center",
        }}
      >
        <div style={{ flex: 1, maxWidth: portrait ? "100%" : 880, position: "relative", zIndex: 2 }}>
          <Eyebrow delay={c0 + 0.05} color={COLORS.warn} dot>
            {content.eyebrow ?? "08 — GUARDRAILS"}
          </Eyebrow>

          <div style={{ marginTop: 18 }}>
            <KineticHeadline
              delay={c0 + 0.12}
              size={portrait ? 76 : 92}
              lineHeight={1.02}
              lines={[
                { parts: [{ text: content.title ?? "Not magic." }] },
                { parts: [{ text: content.accent ?? "Just a loop.", accent: true }] },
              ]}
            />
          </div>

          <TamilLine delay={c0 + 0.5} size={portrait ? 23 : 25} maxWidth={660} style={{ marginTop: 22 }}>
            {content.subline}
          </TamilLine>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
              marginTop: 24,
              opacity: riseIn(frame, fps, c1, 0.5),
            }}
          >
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 8,
                padding: "7px 11px",
                borderRadius: 6,
                border: `1px solid ${COLORS.warn}55`,
                background: "rgba(251,191,36,0.07)",
                fontFamily: FONT.mono,
                fontSize: 10,
                letterSpacing: "0.12em",
                color: COLORS.warn,
              }}
            >
              <Pause size={11} strokeWidth={2.4} />
              {paused ? "PAUSED" : "RUNNING"}
            </span>
            <MonoLabel size={10} color={COLORS.faint}>
              WAITING IS A FEATURE
            </MonoLabel>
          </div>

          <div style={{ marginTop: portrait ? 24 : 32, display: "flex", flexDirection: "column", gap: 9 }}>
            {notes.map((note, i) => {
              const p = riseIn(frame, fps, c3 + 0.1 + i * 0.14, 0.4);
              return (
                <div key={note} style={{ display: "flex", alignItems: "center", gap: 10, opacity: p, transform: `translateX(${(1 - p) * 12}px)` }}>
                  <ShieldCheck size={14} color={COLORS.accent} strokeWidth={1.8} />
                  <span style={{ fontFamily: FONT.mono, fontSize: portrait ? 10 : 11, letterSpacing: "0.07em", color: COLORS.muted }}>
                    {note}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div
          style={{
            width: portrait ? "100%" : 610,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 14,
            opacity: cardP,
            transform: `translateY(${(1 - cardP) * 30}px)`,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 9, alignSelf: "flex-start" }}>
            <span style={{ width: 6, height: 6, borderRadius: 99, background: COLORS.accent }} />
            <MonoLabel size={10} color={COLORS.accent}>
              HUMAN IN THE LOOP
            </MonoLabel>
          </div>
          <ApprovalCard
            title={content.approval?.title ?? "Send this email?"}
            detail={content.approval?.detail ?? "To: 12 clients · March update"}
            action={content.approval?.action ?? "NEEDS APPROVAL"}
            note={content.approval?.note ?? "No permission, no action."}
            width={portrait ? 760 : 600}
            delay={c2}
          />
          <div
            style={{
              width: portrait ? 760 : 600,
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              marginTop: 2,
              opacity: riseIn(frame, fps, c3 + 0.2, 0.5),
            }}
          >
            <MonoLabel size={9} color={COLORS.faint}>
              THE AGENT CANNOT SKIP THIS STEP
            </MonoLabel>
            <span style={{ fontFamily: FONT.mono, fontSize: 10, color: COLORS.accent }}>
              GUARDRAILS
            </span>
          </div>
        </div>
      </div>
    </SceneCanvas>
  );
}
