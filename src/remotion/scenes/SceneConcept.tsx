import React from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import { ArrowDown, ArrowRight, ArrowUpRight, CircleDot } from "lucide-react";
import type { TimelineScene } from "../../shared/types";
import { COLORS, FONT, withAlpha } from "../theme";
import { riseIn, springIn } from "../lib/anim";
import { Eyebrow, KineticHeadline, MonoLabel, TamilLine } from "../components/Text";
import { SceneBackdrop, SceneCanvas } from "../components/SceneCanvas";
import { fitHeadline } from "../lib/type";

/**
 * Generic teaching scene with meaning-driven layouts:
 * - "cards"  — three idea cards activating cue by cue (default)
 * - "split"  — contrast: two panels with a VS badge (ஆனால் / however…)
 * - "flow"   — cause chain with arrows (அதனால் / because…)
 * - "quote"  — short emphatic statement, poster-style centred type
 * - "define" — definition card (என்பது / means…)
 */
export function SceneConcept({ scene }: { scene: TimelineScene }) {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const portrait = height > width;
  const content = scene.content;
  const seconds = frame / fps;
  const variant = content.variant ?? "cards";

  const points =
    content.points && content.points.length > 0
      ? content.points
      : [
          { label: "IDEA", tamil: "மையக் கருத்து", detail: "what this means" },
          { label: "WHY", tamil: "ஏன் முக்கியம்", detail: "why it matters" },
          { label: "HOW", tamil: "எப்படி செய்வது", detail: "how to apply it" },
        ];

  const cueStarts = scene.cues.map((cue) => cue.start);
  const pointStart = (i: number, total: number): number => {
    const fallback =
      total > 1 ? (i / total) * Math.max(0.4, scene.durationSec * 0.65) : 0.3;
    return Math.min(cueStarts[i] ?? fallback, Math.max(0.15, scene.durationSec - 0.5));
  };

  const title = content.title ?? scene.narration;
  const headline = fitHeadline(
    title,
    portrait ? 900 : 1120,
    portrait ? 54 : 66,
    34,
    variant === "quote" ? 3 : 2,
  );
  const headerDelay = 0.12;

  const Header = (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 30 }}>
      <div style={{ maxWidth: portrait ? "100%" : 1200 }}>
        <Eyebrow delay={headerDelay}>{content.eyebrow ?? scene.section}</Eyebrow>
        <div style={{ marginTop: portrait ? 18 : 22 }}>
          <KineticHeadline
            delay={headerDelay + 0.1}
            size={headline.size}
            lineHeight={1.18}
            lines={headline.lines.map((line) => ({ parts: [{ text: line }] }))}
          />
        </div>
        {content.subline ? (
          <TamilLine
            delay={headerDelay + 0.4}
            size={portrait ? 22 : 24}
            maxWidth={portrait ? 900 : 960}
            style={{ marginTop: 16 }}
          >
            {content.subline}
          </TamilLine>
        ) : null}
      </div>

      {!portrait ? (
        <div style={{ textAlign: "right", opacity: riseIn(frame, fps, 0.5, 0.6), paddingTop: 6 }}>
          <MonoLabel size={10} color={COLORS.faint}>
            {content.kicker ?? "CONCEPT BREAKDOWN"}
          </MonoLabel>
          <div style={{ marginTop: 9, height: 1, width: 220, background: COLORS.line, marginLeft: "auto" }} />
        </div>
      ) : null}
    </div>
  );

  const Stamp = ({ center = false }: { center?: boolean }) => (
    <div
      style={{
        position: "absolute",
        left: center ? "50%" : 0,
        transform: center ? "translateX(-50%)" : undefined,
        bottom: 0,
        display: "flex",
        alignItems: "center",
        gap: 10,
        opacity: riseIn(frame, fps, (cueStarts[points.length - 1] ?? 1) + 0.2, 0.5),
      }}
    >
      <span style={{ width: 6, height: 6, borderRadius: 99, background: COLORS.accent }} />
      <MonoLabel size={10} color={COLORS.accent}>
        {content.stamp ?? "ONE IDEA AT A TIME"}
      </MonoLabel>
    </div>
  );

  // ---- QUOTE: poster-style centred statement ---------------------------------
  if (variant === "quote") {
    const quoteHeadline = fitHeadline(title, portrait ? 900 : 1420, portrait ? 72 : 92, 38, 3);
    const sub = points[0]?.tamil && points[0].tamil !== title ? points[0].tamil : content.subline;
    return (
      <SceneCanvas scene={scene}>
        <SceneBackdrop variant="spotlight" />
        <div
          style={{
            position: "absolute",
            right: portrait ? -10 : 30,
            top: portrait ? -120 : -130,
            fontFamily: FONT.mono,
            fontSize: portrait ? 360 : 480,
            fontWeight: 500,
            lineHeight: 1,
            letterSpacing: "-0.08em",
            color: "rgba(245,245,245,0.022)",
            pointerEvents: "none",
          }}
        >
          {String((scene.index % 9) + 1).padStart(2, "0")}
        </div>
        <div
          style={{
            flex: 1,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            textAlign: "center",
            paddingBottom: portrait ? 60 : 30,
          }}
        >
          <Eyebrow delay={0.1} style={{ alignSelf: "center" }}>
            {content.eyebrow ?? scene.section}
          </Eyebrow>
          <div style={{ marginTop: 28, maxWidth: portrait ? 940 : 1460 }}>
            <KineticHeadline
              delay={0.22}
              size={quoteHeadline.size}
              lineHeight={1.14}
              lines={quoteHeadline.lines.map((line) => ({ parts: [{ text: line }] }))}
              style={{ textAlign: "center" }}
            />
          </div>
          <div
            style={{
              marginTop: 30,
              height: 6,
              width: 180,
              borderRadius: 99,
              background: `linear-gradient(90deg, ${COLORS.accent}, ${COLORS.accent2})`,
              transform: `scaleX(${riseIn(frame, fps, 0.6, 0.7)})`,
            }}
          />
          {sub ? (
            <TamilLine
              delay={0.75}
              size={portrait ? 23 : 27}
              maxWidth={portrait ? 860 : 1080}
              style={{ marginTop: 24, textAlign: "center" }}
            >
              {sub}
            </TamilLine>
          ) : null}
        </div>
        <Stamp center />
      </SceneCanvas>
    );
  }

  // ---- SPLIT: contrast panels with VS badge -----------------------------------
  if (variant === "split") {
    const sides = [points[0], points[1] ?? points[0]].filter(Boolean);
    return (
      <SceneCanvas scene={scene}>
        <SceneBackdrop variant="split" />
        {Header}
        <div
          style={{
            marginTop: portrait ? 34 : 52,
            position: "relative",
            display: "flex",
            flexDirection: portrait ? "column" : "row",
            gap: portrait ? 44 : 72,
            alignItems: "stretch",
          }}
        >
          {sides.map((point, i) => {
            const start = pointStart(i, sides.length);
            const active = seconds >= start - 0.05;
            const p = riseIn(frame, fps, start, 0.5);
            const pop = springIn(frame, fps, start, { damping: 20, stiffness: 130 });
            const fitted = fitHeadline(point.tamil ?? "", portrait ? 700 : 640, portrait ? 30 : 34, 20, 4);
            const isRight = i === 1;
            return (
              <div
                key={`${point.label}-${i}`}
                style={{
                  flex: 1,
                  minHeight: portrait ? 190 : 320,
                  borderRadius: 22,
                  border: `1px solid ${active && isRight ? COLORS.accentLine : COLORS.line}`,
                  background:
                    active && isRight
                      ? `linear-gradient(180deg, ${withAlpha(COLORS.accent, 0.12)}, ${COLORS.panel} 78%)`
                      : COLORS.panel,
                  padding: portrait ? "24px 26px" : "30px 32px",
                  opacity: p,
                  transform: `translateY(${(1 - p) * 24}px) scale(${0.98 + pop * 0.02})`,
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "center",
                }}
              >
                <MonoLabel size={11} color={active && isRight ? COLORS.accent : COLORS.faint}>
                  {point.label}
                </MonoLabel>
                <div style={{ marginTop: 18 }}>
                  {fitted.lines.map((line, lineIndex) => (
                    <div
                      key={lineIndex}
                      style={{
                        fontFamily: FONT.sans,
                        fontWeight: 600,
                        fontSize: fitted.size,
                        lineHeight: 1.28,
                        color: active ? (isRight ? COLORS.accent2 : COLORS.dim) : COLORS.muted,
                      }}
                    >
                      {line}
                    </div>
                  ))}
                </div>
                {point.detail ? (
                  <div style={{ marginTop: 12, fontSize: 14, color: COLORS.faint }}>{point.detail}</div>
                ) : null}
              </div>
            );
          })}
          <div
            style={{
              position: "absolute",
              left: portrait ? "50%" : "50%",
              top: portrait ? "50%" : "50%",
              transform: `translate(-50%, -50%) scale(${springIn(frame, fps, pointStart(1, sides.length), { damping: 16, stiffness: 150 })})`,
              width: portrait ? 58 : 66,
              height: portrait ? 58 : 66,
              borderRadius: 99,
              background: COLORS.accent,
              color: COLORS.accentInk,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontFamily: FONT.mono,
              fontSize: 17,
              fontWeight: 700,
              boxShadow: `0 0 34px ${withAlpha(COLORS.accent, 0.6)}`,
              zIndex: 2,
            }}
          >
            VS
          </div>
        </div>
        <Stamp />
      </SceneCanvas>
    );
  }

  // ---- FLOW: cause chain with arrows -------------------------------------------
  if (variant === "flow") {
    const chain = points.slice(0, 3);
    return (
      <SceneCanvas scene={scene}>
        <SceneBackdrop variant="grid" />
        {Header}
        <div
          style={{
            marginTop: portrait ? 38 : 56,
            display: "flex",
            flexDirection: portrait ? "column" : "row",
            gap: portrait ? 16 : 14,
            alignItems: "stretch",
          }}
        >
          {chain.map((point, i) => {
            const start = pointStart(i, chain.length);
            const active = seconds >= start - 0.05;
            const p = riseIn(frame, fps, start, 0.5);
            const fitted = fitHeadline(point.tamil ?? "", portrait ? 700 : 430, portrait ? 24 : 27, 16, 4);
            const Arrow = portrait ? ArrowDown : ArrowRight;
            return (
              <React.Fragment key={`${point.label}-${i}`}>
                {i > 0 ? (
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      flexShrink: 0,
                      opacity: p,
                      padding: portrait ? "2px 0" : "0 2px",
                    }}
                  >
                    <Arrow size={portrait ? 22 : 26} color={active ? COLORS.accent : COLORS.faint} strokeWidth={2.2} />
                  </div>
                ) : null}
                <div
                  style={{
                    flex: 1,
                    minHeight: portrait ? 120 : 270,
                    borderRadius: 20,
                    border: `1px solid ${active ? COLORS.accentLine : COLORS.line}`,
                    background: active
                      ? `linear-gradient(180deg, ${withAlpha(COLORS.accent, 0.1)}, ${COLORS.panel} 78%)`
                      : COLORS.panel,
                    padding: portrait ? "20px 22px" : "26px 24px",
                    opacity: p,
                    transform: `translateY(${(1 - p) * 20}px)`,
                    position: "relative",
                    overflow: "hidden",
                    display: "flex",
                    flexDirection: "column",
                    justifyContent: "center",
                  }}
                >
                  <div
                    style={{
                      position: "absolute",
                      left: portrait ? 0 : 0,
                      top: 0,
                      right: 0,
                      height: 3,
                      background: active ? COLORS.accent : "transparent",
                    }}
                  />
                  <MonoLabel size={10} color={active ? COLORS.accent : COLORS.faint}>
                    {point.label}
                  </MonoLabel>
                  <div style={{ marginTop: 14 }}>
                    {fitted.lines.map((line, lineIndex) => (
                      <div
                        key={lineIndex}
                        style={{
                          fontFamily: FONT.sans,
                          fontWeight: 550,
                          fontSize: fitted.size,
                          lineHeight: 1.3,
                          color: active ? COLORS.ink : COLORS.muted,
                        }}
                      >
                        {line}
                      </div>
                    ))}
                  </div>
                </div>
              </React.Fragment>
            );
          })}
        </div>
        <Stamp />
      </SceneCanvas>
    );
  }

  // ---- DEFINE: definition card ---------------------------------------------------
  if (variant === "define") {
    const termMatch = title.match(/^(.+?)(?:\s*(?:என்பது|என்றால்|means|is called)\s*)/i);
    const definedTerm = termMatch?.[1]?.trim();
    const definitionText = points.map((point) => point.tamil).filter(Boolean).join(" ") || scene.narration;
    const fitted = fitHeadline(definitionText, portrait ? 820 : 1320, portrait ? 32 : 38, 20, 4);
    const p = riseIn(frame, fps, 0.35, 0.6);
    return (
      <SceneCanvas scene={scene}>
        <SceneBackdrop variant="grid" />
        {Header}
        <div
          style={{
            marginTop: portrait ? 34 : 48,
            borderRadius: 22,
            border: `1px solid ${COLORS.accentLine}`,
            background: `linear-gradient(180deg, ${withAlpha(COLORS.accent, 0.1)}, ${COLORS.panel} 80%)`,
            padding: portrait ? "28px 30px" : "36px 40px",
            position: "relative",
            overflow: "hidden",
            opacity: p,
            transform: `translateY(${(1 - p) * 26}px)`,
            maxWidth: portrait ? "100%" : 1480,
          }}
        >
          <div
            style={{
              position: "absolute",
              left: 0,
              top: 0,
              bottom: 0,
              width: 5,
              background: COLORS.accent,
            }}
          />
          <div style={{ display: "flex", alignItems: "baseline", gap: 18, flexWrap: "wrap" }}>
            <MonoLabel size={11} color={COLORS.accent}>
              {definedTerm ? definedTerm.toUpperCase() : "MEANS"}
            </MonoLabel>
            <ArrowRight size={16} color={COLORS.faint} />
            <MonoLabel size={10} color={COLORS.faint}>
              DEFINITION
            </MonoLabel>
          </div>
          <div style={{ marginTop: 18 }}>
            {fitted.lines.map((line, i) => (
              <div
                key={i}
                style={{
                  fontFamily: FONT.sans,
                  fontWeight: 550,
                  fontSize: fitted.size,
                  lineHeight: 1.38,
                  color: COLORS.ink,
                }}
              >
                {line}
              </div>
            ))}
          </div>
          <div style={{ marginTop: 22, display: "flex", alignItems: "center", gap: 10, opacity: riseIn(frame, fps, pointStart(1, points.length), 0.5) }}>
            <span style={{ width: 6, height: 6, borderRadius: 99, background: COLORS.accent }} />
            <MonoLabel size={10} color={COLORS.accent}>
              {content.stamp ?? "IN SIMPLE WORDS"}
            </MonoLabel>
          </div>
        </div>
        <Stamp />
      </SceneCanvas>
    );
  }

  // ---- CARDS (default) -------------------------------------------------------------
  return (
    <SceneCanvas scene={scene}>
      <SceneBackdrop variant="grid" />

      <div
        style={{
          position: "absolute",
          right: portrait ? -10 : 30,
          top: portrait ? -120 : -130,
          fontFamily: FONT.mono,
          fontSize: portrait ? 360 : 480,
          fontWeight: 500,
          lineHeight: 1,
          letterSpacing: "-0.08em",
          color: "rgba(245,245,245,0.022)",
          pointerEvents: "none",
        }}
      >
        {String((scene.index % 9) + 1).padStart(2, "0")}
      </div>

      {Header}

      <div
        style={{
          marginTop: portrait ? 34 : 48,
          display: "flex",
          flexDirection: portrait ? "column" : "row",
          gap: portrait ? 12 : 20,
        }}
      >
        {points.slice(0, 3).map((point, i) => {
          const start = pointStart(i, points.length);
          const active = seconds >= start - 0.05;
          const pop = springIn(frame, fps, start, { damping: 20, stiffness: 130 });
          const p = riseIn(frame, fps, 0.4 + i * 0.1, 0.5);
          return (
            <div
              key={`${point.label}-${i}`}
              style={{
                flex: portrait ? "none" : 1,
                minHeight: portrait ? 138 : 286,
                borderRadius: 20,
                border: `1px solid ${active ? COLORS.accentLine : COLORS.line}`,
                background: active
                  ? `linear-gradient(180deg, ${withAlpha(COLORS.accent, 0.09)}, ${COLORS.panel} 72%)`
                  : "linear-gradient(180deg, #181F1B, #141A17)",
                padding: portrait ? "22px 24px" : "26px 26px 24px",
                display: "flex",
                flexDirection: portrait ? "row" : "column",
                alignItems: portrait ? "center" : "stretch",
                gap: portrait ? 22 : 0,
                opacity: p,
                transform: `translateY(${(1 - p) * 22}px) scale(${0.99 + pop * 0.01})`,
                boxShadow: active ? `0 34px 80px -55px ${COLORS.accent}cc` : "0 24px 60px -46px #000",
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
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", width: portrait ? 90 : "100%" }}>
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
                <span
                  style={{
                    width: 30,
                    height: 30,
                    borderRadius: 99,
                    border: `1px solid ${active ? COLORS.accentLine : COLORS.line}`,
                    background: active ? COLORS.accentSoft : "rgba(255,255,255,0.02)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <CircleDot size={13} color={active ? COLORS.accent : COLORS.muted} strokeWidth={2} />
                </span>
              </div>

              <div style={{ flex: 1, marginTop: portrait ? 0 : "auto" }}>
                <div
                  style={{
                    fontFamily: FONT.mono,
                    fontSize: portrait ? 18 : 20,
                    letterSpacing: "0.1em",
                    color: active ? COLORS.ink : COLORS.dim,
                  }}
                >
                  {point.label}
                </div>
                {point.tamil ? (
                  <div
                    style={{
                      fontFamily: FONT.sans,
                      fontWeight: 500,
                      color: active ? COLORS.accent2 : COLORS.muted,
                      marginTop: 6,
                    }}
                  >
                    {(() => {
                      const fitted = fitHeadline(
                        point.tamil,
                        portrait ? 650 : 492,
                        portrait ? 17 : 20,
                        13,
                        3,
                      );
                      return fitted.lines.map((line, lineIndex) => (
                        <div
                          key={lineIndex}
                          style={{ fontSize: fitted.size, lineHeight: 1.32 }}
                        >
                          {line}
                        </div>
                      ));
                    })()}
                  </div>
                ) : null}
                {point.detail ? (
                  <div
                    style={{
                      fontFamily: FONT.sans,
                      fontSize: portrait ? 13 : 14,
                      lineHeight: 1.45,
                      color: COLORS.faint,
                      marginTop: portrait ? 4 : 12,
                    }}
                  >
                    {point.detail}
                  </div>
                ) : null}
              </div>

              {!portrait ? (
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    paddingTop: 14,
                    borderTop: `1px solid ${COLORS.line}`,
                  }}
                >
                  <span
                    style={{
                      fontFamily: FONT.mono,
                      fontSize: 9,
                      letterSpacing: "0.1em",
                      color: active ? COLORS.accent : COLORS.faint,
                    }}
                  >
                    {active ? "ON SCREEN" : "STANDBY"}
                  </span>
                  <ArrowUpRight size={13} color={active ? COLORS.accent : COLORS.faint} strokeWidth={1.8} />
                </div>
              ) : null}
            </div>
          );
        })}
      </div>

      <Stamp />
    </SceneCanvas>
  );
}
