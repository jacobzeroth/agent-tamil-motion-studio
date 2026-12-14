import React from "react";
import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { ArrowRight, RefreshCw, Sparkles } from "lucide-react";
import type { TimelineScene } from "../../shared/types";
import { COLORS, FONT } from "../theme";
import { riseIn, springIn } from "../lib/anim";
import { BrandMark } from "../components/Stage";
import { Eyebrow, KineticHeadline, MonoLabel, TamilLine } from "../components/Text";
import { SceneCanvas } from "../components/SceneCanvas";
import { fitSingleLine } from "../lib/type";

export function SceneOutro({ scene }: { scene: TimelineScene }) {
  const frame = useCurrentFrame();
  const { fps, width, height, durationInFrames } = useVideoConfig();
  const portrait = height > width;
  const content = scene.content;
  const seconds = frame / fps;
  const c0 = scene.cues[0]?.start ?? 0.1;
  const c1 = scene.cues[1]?.start ?? 0.8;
  const c2 = scene.cues[2]?.start ?? 1.6;
  const total = Math.round(scene.durationSec * fps);
  const fadeOut = interpolate(frame, [total - 28, total - 4], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const chips = content.chips ?? ["OBSERVE", "THINK", "ACT", "REPEAT"];
  const chipsP = springIn(frame, fps, c2, { damping: 24, stiffness: 100 });
  const nextP = riseIn(frame, fps, c2 + 0.35, 0.6);
  const outroTitle = content.title ?? "Less chat.";
  const outroAccent = content.accent ?? "More done.";
  const baseSize = portrait ? 86 : 104;
  const maxWidth = portrait ? 900 : 1600;
  const fittedSize = Math.min(
    fitSingleLine(outroTitle, maxWidth, baseSize, 44).size,
    fitSingleLine(outroAccent, maxWidth, baseSize, 44).size,
  );

  return (
    <SceneCanvas scene={scene} camera={false}>
      <div
        style={{
          position: "absolute",
          left: "50%",
          top: "46%",
          width: portrait ? 900 : 1100,
          height: portrait ? 900 : 700,
          transform: "translate(-50%, -50%)",
          pointerEvents: "none",
        }}
      >
        <div
          style={{
            position: "absolute",
            inset: 0,
            border: `1px solid ${COLORS.accent}18`,
            borderRadius: "50%",
            transform: `scale(${0.9 + chipsP * 0.1})`,
            opacity: 0.9,
          }}
        />
        <div
          style={{
            position: "absolute",
            inset: portrait ? 90 : 80,
            border: `1px dashed ${COLORS.accent}22`,
            borderRadius: "50%",
            transform: `rotate(${frame * 0.22}deg)`,
          }}
        />
        <div
          style={{
            position: "absolute",
            inset: "35%",
            background: `radial-gradient(circle, ${COLORS.accent}12, transparent 68%)`,
          }}
        />
      </div>

      <div
        style={{
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          textAlign: "center",
          position: "relative",
          zIndex: 2,
        }}
      >
        <Eyebrow delay={0.1} color={COLORS.faint} dot={false}>
          {content.eyebrow ?? "10 — OUTRO"}
        </Eyebrow>

        <div style={{ marginTop: portrait ? 40 : 28 }}>
          <KineticHeadline
            delay={c0}
            stagger={0.12}
            size={fittedSize}
            lineHeight={1.04}
            style={{ textAlign: "center" }}
            lines={[
              { parts: [{ text: outroTitle }] },
              { parts: [{ text: outroAccent, accent: true }] },
            ]}
          />
        </div>

        <TamilLine delay={c1 + 0.5} size={portrait ? 24 : 26} color={COLORS.muted} style={{ marginTop: portrait ? 26 : 24 }}>
          {content.tagline}
        </TamilLine>

        <div
          style={{
            marginTop: portrait ? 40 : 34,
            display: "flex",
            alignItems: "center",
            gap: portrait ? 6 : 10,
            opacity: chipsP,
            transform: `translateY(${(1 - chipsP) * 18}px)`,
            flexWrap: "wrap",
            justifyContent: "center",
          }}
        >
          {chips.map((chip, i) => (
            <React.Fragment key={chip}>
              {i > 0 ? <ArrowRight size={12} color={COLORS.faint} strokeWidth={1.8} /> : null}
              <span
                style={{
                  padding: portrait ? "8px 10px" : "9px 13px",
                  borderRadius: 6,
                  border: `1px solid ${i === chips.length - 1 ? COLORS.accentLine : COLORS.line}`,
                  background: i === chips.length - 1 ? COLORS.accentSoft : "rgba(255,255,255,0.02)",
                  fontFamily: FONT.mono,
                  fontSize: portrait ? 10 : 11,
                  letterSpacing: "0.14em",
                  color: i === chips.length - 1 ? COLORS.accent : COLORS.muted,
                }}
              >
                {chip}
              </span>
            </React.Fragment>
          ))}
          <RefreshCw size={13} color={COLORS.accent} strokeWidth={1.8} style={{ marginLeft: 6 }} />
        </div>

        <div
          style={{
            marginTop: portrait ? 52 : 48,
            display: "flex",
            alignItems: "center",
            gap: 14,
            opacity: riseIn(frame, fps, 0.55, 0.7),
          }}
        >
          <BrandMark size={portrait ? 38 : 42} />
          <div style={{ textAlign: "left" }}>
            <div style={{ fontFamily: FONT.mono, fontSize: portrait ? 17 : 19, letterSpacing: "0.22em", color: COLORS.ink }}>
              {content.brand ?? "AGENT TAMIL"}
            </div>
            <div style={{ fontFamily: FONT.mono, fontSize: 10, letterSpacing: "0.14em", color: COLORS.faint, marginTop: 4 }}>
              AI, EXPLAINED IN TAMIL
            </div>
          </div>
        </div>

        <div
          style={{
            position: "absolute",
            bottom: 0,
            display: "flex",
            alignItems: "center",
            gap: 10,
            opacity: nextP,
          }}
        >
          <Sparkles size={12} color={COLORS.accent} strokeWidth={1.8} />
          <MonoLabel size={10} color={COLORS.faint}>
            {content.next ?? "NEXT — BUILD YOUR FIRST AI AGENT"}
          </MonoLabel>
        </div>
      </div>

      <div style={{ position: "absolute", inset: 0, background: COLORS.black, opacity: fadeOut, pointerEvents: "none" }} />
    </SceneCanvas>
  );
}
