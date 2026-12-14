import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { ArrowRight, Check, Cpu, RotateCw, Wrench } from "lucide-react";
import type { TimelineScene } from "../../shared/types";
import { COLORS, FONT } from "../theme";
import { riseIn, springIn } from "../lib/anim";
import { Eyebrow, KineticHeadline, MaskLine, MonoLabel, TamilLine } from "../components/Text";
import { ChatCard, Pill } from "../components/UI";
import { SceneBackdrop, SceneCanvas } from "../components/SceneCanvas";
import { fitHeadline, fitSingleLine } from "../lib/type";

export function SceneTitle({ scene }: { scene: TimelineScene }) {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const portrait = height > width;
  const content = scene.content;
  const seconds = frame / fps;
  const agentCue = scene.cues[1]?.start ?? 3.4;
  const agentP = springIn(frame, fps, agentCue + 0.15, { damping: 22, stiffness: 120 });
  const chatDim = seconds > agentCue - 0.1;
  const arrowP = riseIn(frame, fps, agentCue + 0.5, 0.5);
  const titleText = content.title ?? "AI-ஐ நிறைய பயன்படுத்தியிருப்பீங்க.";
  const headline = fitHeadline(
    titleText,
    portrait ? 900 : 860,
    portrait ? 57 : 63,
    40,
    3,
  );
  const maxAccentWidth = portrait ? 900 : 860;
  const baseAccentSize = portrait ? 80 : 94;
  const accentPrefix = content.accentPrefix ?? "";
  const accentText = [accentPrefix, content.accent].filter(Boolean).join(" ");
  const accentFit = fitSingleLine(accentText, maxAccentWidth, baseAccentSize, 44);
  const accentTruncated = accentFit.text !== accentText;

  return (
    <SceneCanvas scene={scene}>
      <SceneBackdrop variant="grid" />
      {!portrait ? (
        <div
          style={{
            position: "absolute",
            right: -40,
            top: -170,
            fontFamily: FONT.sans,
            fontSize: 620,
            fontWeight: 700,
            color: "rgba(245,245,245,0.018)",
            letterSpacing: "-0.08em",
            lineHeight: 1,
          }}
        >
          ?
        </div>
      ) : null}

      <div
        style={{
          display: "flex",
          flexDirection: portrait ? "column" : "row",
          alignItems: portrait ? "stretch" : "center",
          gap: portrait ? 54 : 76,
          height: portrait ? "auto" : "100%",
        }}
      >
        <div style={{ flex: portrait ? "none" : 1.06, maxWidth: portrait ? "100%" : 860 }}>
          <Eyebrow delay={0.15}>{content.eyebrow ?? "AGENT TAMIL — EXPLAINER 01"}</Eyebrow>

          <div style={{ marginTop: portrait ? 22 : 30 }}>
            <KineticHeadline
              delay={0.3}
              stagger={0.1}
              size={headline.size}
              lineHeight={1.24}
              lines={headline.lines.map((line) => ({ parts: [{ text: line }] }))}
            />
          </div>

          {content.accent ? (
            <MaskLine delay={agentCue + 0.04} duration={0.8} style={{ marginTop: portrait ? 4 : 6 }}>
              <div
                style={{
                  fontFamily: FONT.sans,
                  fontSize: accentFit.size,
                  fontWeight: 650,
                  lineHeight: 1.02,
                  letterSpacing: "-0.05em",
                  color: COLORS.ink,
                  display: "flex",
                  alignItems: "baseline",
                  gap: "0.22em",
                  flexWrap: "wrap",
                }}
              >
                {accentTruncated ? (
                  <span style={{ color: COLORS.accent }}>{accentFit.text}</span>
                ) : (
                  <>
                    {content.accentPrefix ? <span>{content.accentPrefix}</span> : null}
                    <span style={{ color: COLORS.accent }}>{content.accent}</span>
                  </>
                )}
              </div>
            </MaskLine>
          ) : null}

          <TamilLine delay={agentCue + 0.35} size={portrait ? 24 : 26} maxWidth={680} style={{ marginTop: portrait ? 20 : 26 }}>
            {content.subline}
          </TamilLine>

          <div style={{ display: "flex", gap: 10, marginTop: portrait ? 26 : 34, flexWrap: "wrap" }}>
            {[
              { icon: <Cpu size={13} strokeWidth={1.8} />, label: "MODEL" },
              { icon: <Wrench size={13} strokeWidth={1.8} />, label: "TOOLS" },
              { icon: <RotateCw size={13} strokeWidth={1.8} />, label: "LOOP" },
            ].map((item, i) => {
              const p = riseIn(frame, fps, agentCue + 0.7 + i * 0.12, 0.45);
              return (
                <div key={item.label} style={{ opacity: p, transform: `translateY(${(1 - p) * 10}px)` }}>
                  <Pill icon={item.icon}>{item.label}</Pill>
                </div>
              );
            })}
          </div>
        </div>

        <div
          style={{
            flex: portrait ? "none" : 0.94,
            display: "flex",
            flexDirection: "column",
            alignItems: portrait ? "center" : "flex-end",
            gap: 16,
            position: "relative",
            marginTop: portrait ? 8 : 0,
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
              opacity: arrowP,
              transform: `translateY(${(1 - arrowP) * 8}px)`,
              alignSelf: portrait ? "center" : "flex-end",
            }}
          >
            <MonoLabel color={COLORS.faint} size={11}>
              TEXT ONLY
            </MonoLabel>
            <ArrowRight size={13} color={COLORS.accent} strokeWidth={2} />
            <MonoLabel color={COLORS.accent} size={11}>
              TAKES ACTION
            </MonoLabel>
          </div>

          <div style={{ position: "relative" }}>
            <ChatCard
              width={portrait ? 900 : 610}
              user={content.chat?.user ?? "Plan my trip to Tokyo"}
              assistant={content.chat?.assistant ?? ["Sure — here's a plan:"]}
              footer={content.chat?.footer}
              badge={content.badge ?? "TEXT ONLY"}
              delay={0.45}
              dim={chatDim}
            />

            <div
              style={{
                position: "absolute",
                left: portrait ? -70 : -54,
                bottom: -36,
                padding: "12px 17px",
                borderRadius: 12,
                border: `1px solid ${COLORS.accentLine}`,
                background: "#15201B",
                boxShadow: `0 24px 60px -26px ${COLORS.accent}55`,
                display: "flex",
                alignItems: "center",
                gap: 10,
                opacity: agentP,
                transform: `translateY(${(1 - agentP) * 26}px) scale(${0.94 + agentP * 0.06})`,
              }}
            >
              <span
                style={{
                  width: 24,
                  height: 24,
                  borderRadius: 99,
                  background: COLORS.accent,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Check size={14} color={COLORS.accentInk} strokeWidth={3} />
              </span>
              <div>
                <div style={{ fontFamily: FONT.mono, fontSize: 10, letterSpacing: "0.16em", color: COLORS.accent }}>
                  AGENT
                </div>
                <div style={{ fontFamily: FONT.sans, fontSize: 17, color: COLORS.ink, marginTop: 2 }}>
                  Does the work.
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {!portrait ? (
        <div
          style={{
            position: "absolute",
            left: 0,
            bottom: 10,
            display: "flex",
            alignItems: "center",
            gap: 12,
            opacity: interpolate(frame, [20, 40], [0, 1], { extrapolateRight: "clamp" }),
          }}
        >
          <div style={{ width: 34, height: 1, background: COLORS.accent }} />
          <span style={{ fontFamily: FONT.mono, fontSize: 11, letterSpacing: "0.16em", color: COLORS.faint }}>
            A 60-SECOND EXPLAINER
          </span>
        </div>
      ) : null}
    </SceneCanvas>
  );
}
