import React from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import { ArrowUpRight } from "lucide-react";
import type { TimelineScene } from "../../shared/types";
import { COLORS, FONT , withAlpha } from "../theme";
import { riseIn, springIn } from "../lib/anim";
import { Eyebrow, KineticHeadline, MonoLabel, TamilLine } from "../components/Text";
import { AgentHub, toolIcon } from "../components/UI";
import { SceneBackdrop, SceneCanvas } from "../components/SceneCanvas";

type Box = { x: number; y: number; w: number; h: number };

export function SceneTools({ scene }: { scene: TimelineScene }) {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const portrait = height > width;
  const content = scene.content;
  const seconds = frame / fps;
  const tools = content.tools ?? [];
  const cueStarts = scene.cues.map((c) => c.start);
  const allCue = cueStarts[4] ?? 4;
  const allOn = seconds >= allCue - 0.05;

  const diagramW = portrait ? 936 : 1728;
  const diagramH = portrait ? 720 : 580;
  const hub = portrait ? { x: 468, y: 112 } : { x: 864, y: 292 };
  const hubSize = portrait ? 150 : 176;
  const cardW = portrait ? 444 : 400;
  const cardH = portrait ? 168 : 178;
  const positions: Box[] = portrait
    ? [
        { x: 22, y: 260, w: cardW, h: cardH },
        { x: 470, y: 260, w: cardW, h: cardH },
        { x: 22, y: 452, w: cardW, h: cardH },
        { x: 470, y: 452, w: cardW, h: cardH },
      ]
    : [
        { x: 14, y: 58, w: cardW, h: cardH },
        { x: 1314, y: 58, w: cardW, h: cardH },
        { x: 14, y: 356, w: cardW, h: cardH },
        { x: 1314, y: 356, w: cardW, h: cardH },
      ];
  const centers = positions.map((p) => ({ x: p.x + p.w / 2, y: p.y + p.h / 2 }));

  return (
    <SceneCanvas scene={scene}>
      <SceneBackdrop variant="grid" />

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 30 }}>
        <div>
          <Eyebrow delay={0.08}>{content.eyebrow ?? "07 — TOOLS"}</Eyebrow>
          <div style={{ marginTop: 14 }}>
            <KineticHeadline
              delay={0.2}
              size={portrait ? 55 : 58}
              lineHeight={1.14}
              lines={[{ parts: [{ text: content.title ?? "Tools இல்லாம agent இல்ல." }] }]}
            />
          </div>
          <TamilLine delay={0.45} size={portrait ? 21 : 22} style={{ marginTop: 10 }}>
            {content.subline}
          </TamilLine>
        </div>
        {!portrait ? (
          <div style={{ textAlign: "right", opacity: riseIn(frame, fps, 0.6, 0.6), paddingBottom: 4 }}>
            <MonoLabel size={10} color={COLORS.faint}>
              {content.note ?? "HANDS, NOT JUST A BRAIN."}
            </MonoLabel>
            <div style={{ marginTop: 9, height: 1, width: 260, background: COLORS.line, marginLeft: "auto" }} />
          </div>
        ) : null}
      </div>

      <div style={{ position: "relative", height: diagramH, marginTop: portrait ? 10 : 8 }}>
        <svg
          width="100%"
          height={diagramH}
          viewBox={`0 0 ${diagramW} ${diagramH}`}
          style={{ position: "absolute", inset: 0, overflow: "visible" }}
        >
          {positions.map((box, i) => {
            const c = centers[i];
            const active = seconds >= (cueStarts[i] ?? 0) - 0.05 || allOn;
            const midX = (hub.x + c.x) / 2;
            const d = `M ${hub.x} ${hub.y} C ${midX} ${hub.y}, ${midX} ${c.y}, ${c.x} ${c.y}`;
            const t = ((seconds * 0.55 + i * 0.23) % 1);
            const px = hub.x + (c.x - hub.x) * t;
            const py = hub.y + (c.y - hub.y) * t;
            return (
              <g key={i}>
                <path d={d} fill="none" stroke={active ? COLORS.accentLine : COLORS.line} strokeWidth={1} opacity={active ? 0.9 : 0.5} />
                {active ? (
                  <>
                    <circle cx={px} cy={py} r={3.4} fill={COLORS.accent} />
                    <circle cx={px} cy={py} r={8} fill="none" stroke={COLORS.accent} strokeWidth={1} opacity={0.25} />
                  </>
                ) : null}
              </g>
            );
          })}
        </svg>

        <div
          style={{
            position: "absolute",
            left: hub.x - hubSize / 2,
            top: hub.y - hubSize / 2,
            transform: "translateY(-4px)",
          }}
        >
          <AgentHub size={hubSize} delay={0.4} />
        </div>

        {tools.map((tool, i) => {
          const pos = positions[i];
          if (!pos) return null;
          const start = cueStarts[i] ?? 0.8 + i * 1.2;
          const active = seconds >= start - 0.05 || allOn;
          const p = riseIn(frame, fps, 0.5 + i * 0.1, 0.5);
          const pop = springIn(frame, fps, start, { damping: 18, stiffness: 150 });
          return (
            <div
              key={tool.key}
              style={{
                position: "absolute",
                left: pos.x,
                top: pos.y,
                width: pos.w,
                height: pos.h,
                borderRadius: 18,
                border: `1px solid ${active ? COLORS.accentLine : COLORS.line}`,
                background: active
                  ? `linear-gradient(180deg, ${withAlpha(COLORS.accent, 0.1)}, ${COLORS.panel} 70%)`
                  : "linear-gradient(180deg, #181F1B, #141A17)",
                padding: portrait ? "18px 20px" : "20px 22px",
                opacity: p,
                transform: `translateY(${(1 - p) * 20}px) scale(${0.985 + pop * 0.015})`,
                boxShadow: active ? `0 30px 70px -50px ${COLORS.accent}aa` : "0 20px 50px -40px #000",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                <div
                  style={{
                    width: portrait ? 38 : 42,
                    height: portrait ? 38 : 42,
                    borderRadius: 11,
                    border: `1px solid ${active ? COLORS.accentLine : COLORS.line}`,
                    background: active ? COLORS.accentSoft : "rgba(255,255,255,0.02)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  {toolIcon(tool.key, portrait ? 19 : 21, active ? COLORS.accent : COLORS.muted)}
                </div>
                <span style={{ fontFamily: FONT.mono, fontSize: 9, letterSpacing: "0.14em", color: active ? COLORS.accent : COLORS.faint }}>
                  {String(i + 1).padStart(2, "0")}
                </span>
              </div>
              <div style={{ marginTop: portrait ? 12 : 14, display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 8 }}>
                <span
                  style={{
                    fontFamily: FONT.mono,
                    fontSize: portrait ? 17 : 18,
                    letterSpacing: "0.1em",
                    color: active ? COLORS.ink : COLORS.dim,
                  }}
                >
                  {tool.label}
                </span>
                <ArrowUpRight size={13} color={active ? COLORS.accent : COLORS.faint} strokeWidth={1.8} />
              </div>
              <div style={{ fontFamily: FONT.sans, fontSize: portrait ? 15 : 16, color: active ? COLORS.accent2 : COLORS.muted, marginTop: 4 }}>
                {tool.tamil}
              </div>
              <div style={{ fontFamily: FONT.mono, fontSize: 9, letterSpacing: "0.08em", color: COLORS.faint, marginTop: 7 }}>
                {tool.detail}
              </div>
            </div>
          );
        })}
      </div>

      {portrait ? (
        <div style={{ textAlign: "center", marginTop: 6, opacity: riseIn(frame, fps, 0.8, 0.6) }}>
          <MonoLabel size={10} color={COLORS.faint}>
            {content.note ?? "HANDS, NOT JUST A BRAIN."}
          </MonoLabel>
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
          opacity: riseIn(frame, fps, allCue, 0.5),
        }}
      >
        <span style={{ width: 6, height: 6, borderRadius: 99, background: COLORS.accent }} />
        <MonoLabel size={10} color={COLORS.accent}>
          EVERY TOOL IS A PERMISSION. GRANT IT DELIBERATELY.
        </MonoLabel>
      </div>
    </SceneCanvas>
  );
}
