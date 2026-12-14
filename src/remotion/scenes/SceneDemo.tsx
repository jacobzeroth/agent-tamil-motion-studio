import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { Check, CircleDot, PlaneTakeoff, Sparkles } from "lucide-react";
import type { TimelineScene } from "../../shared/types";
import { COLORS, FONT } from "../theme";
import { riseIn, springIn } from "../lib/anim";
import { Eyebrow, KineticHeadline, MonoLabel, TamilLine } from "../components/Text";
import { AgentCursor, ApprovalCard, BrowserWindow, Pill } from "../components/UI";
import { SceneBackdrop, SceneCanvas } from "../components/SceneCanvas";

export function SceneDemo({ scene }: { scene: TimelineScene }) {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const portrait = height > width;
  const content = scene.content;
  const seconds = frame / fps;

  const cue = (i: number, fallback: number) => scene.cues[i]?.start ?? fallback;
  const searchCue = cue(0, 0.3);
  const flightsCue = cue(1, 3.2);
  const compareCue = cue(2, 4.6);
  const approveCue = cue(3, 6.1);
  const bookCue = cue(4, 7.4);

  const approved = seconds >= bookCue - 0.03;
  const askVisible = seconds >= approveCue - 0.1 && !approved;
  const modalFade = interpolate(seconds, [approveCue, approveCue + 0.3, bookCue - 0.15, bookCue + 0.1], [0, 1, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const successP = springIn(frame, fps, bookCue + 0.05, { damping: 18, stiffness: 120 });
  const backdrop = interpolate(seconds, [approveCue, approveCue + 0.35], [0, 0.55], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const clickAt = Math.max(approveCue + 0.3, bookCue - 0.28);
  const clickP = interpolate(seconds, [clickAt, clickAt + 0.42], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const cursorApproach = springIn(frame, fps, approveCue + 0.15, { damping: 24, stiffness: 55 });
  const cursorX = interpolate(cursorApproach, [0, 1], [portrait ? 800 : 1040, portrait ? 610 : 760]);
  const cursorY = interpolate(cursorApproach, [0, 1], [portrait ? 700 : 640, portrait ? 300 : 310]);
  const activeRow = seconds >= compareCue - 0.05 ? 0 : -1;

  const rows = content.browser?.rows ?? [
    { airline: "IndiGo", price: "₹18,420", time: "08:40 — 11:55", tag: "BEST PRICE" },
    { airline: "AirAsia", price: "₹19,850", time: "13:10 — 16:25" },
    { airline: "Singapore Airlines", price: "₹24,900", time: "21:05 — 00:20" },
  ];

  const log = [
    { key: "SEARCH", detail: "42 flights found", at: searchCue },
    { key: "COMPARE", detail: "₹18,420 · best price", at: compareCue },
    { key: "ASK", detail: "Approval requested", at: approveCue },
    { key: "BOOK", detail: "AT-4821 · confirmed", at: bookCue },
  ];
  const logActive = log.reduce((acc, item, i) => (seconds >= item.at - 0.05 ? i : acc), -1);

  const browser = (
    <div
      style={{
        position: "relative",
        width: portrait ? 936 : 1180,
        height: portrait ? 620 : 660,
        opacity: interpolate(seconds, [flightsCue - 0.2, flightsCue + 0.2], [0.55, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        }),
      }}
    >
      <div style={{ position: "absolute", inset: 0, filter: askVisible || approved ? "brightness(0.62) saturate(0.8)" : undefined }}>
        <BrowserWindow
          query={content.browser?.query ?? "cheapest flight Chennai → Singapore"}
          rows={rows}
          width={portrait ? 936 : 1180}
          delay={flightsCue}
          activeRow={activeRow}
          showTags
          queryStart={0.2}
        />
      </div>

      {askVisible ? (
        <div
          style={{
            position: "absolute",
            inset: 0,
            background: `rgba(6,9,8,${backdrop * 0.65})`,
            borderRadius: 22,
          }}
        />
      ) : null}

      <div
        style={{
          position: "absolute",
          left: "50%",
          top: portrait ? 64 : 78,
          transform: `translateX(-50%) scale(${0.96 + modalFade * 0.04})`,
          opacity: modalFade,
          pointerEvents: "none",
        }}
      >
        <ApprovalCard
          title={content.approval?.title ?? "Book this flight?"}
          detail={content.approval?.detail ?? "IndiGo · MAA → SIN · Fri, 14 Mar"}
          price={content.approval?.price ?? "₹18,420"}
          action="WAITING FOR YOU"
          note={content.approval?.note ?? "The agent pauses before spending money."}
          width={portrait ? 620 : 620}
          delay={approveCue}
          approved={approved}
        />
      </div>

      {askVisible ? (
        <AgentCursor x={cursorX} y={cursorY} opacity={1 - Math.min(1, Math.max(0, (seconds - clickAt - 0.35) / 0.3))} label="agent" click={clickP} />
      ) : null}

      {successP > 0.01 ? (
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background: `rgba(6,9,8,${0.58 * successP})`,
            borderRadius: 22,
            opacity: successP,
          }}
        >
          <div
            style={{
              width: portrait ? 660 : 620,
              borderRadius: 24,
              border: `1px solid ${COLORS.accentLine}`,
              background: "linear-gradient(180deg, #1B241F, #121814)",
              boxShadow: `0 50px 120px -40px ${COLORS.accent}66`,
              overflow: "hidden",
              transform: `translateY(${(1 - successP) * 30}px) scale(${0.94 + successP * 0.06})`,
            }}
          >
            <div style={{ height: 6, background: `linear-gradient(90deg, ${COLORS.accent}, ${COLORS.accent2})` }} />
            <div style={{ padding: "34px 34px 28px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
                <div
                  style={{
                    width: 62,
                    height: 62,
                    borderRadius: 99,
                    background: COLORS.accent,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    boxShadow: `0 0 0 8px ${COLORS.accent}14`,
                  }}
                >
                  <Check size={32} color={COLORS.accentInk} strokeWidth={3} />
                </div>
                <div>
                  <div style={{ fontFamily: FONT.mono, fontSize: 12, letterSpacing: "0.2em", color: COLORS.accent }}>
                    {content.result?.label ?? "BOOKED"}
                  </div>
                  <div style={{ fontFamily: FONT.sans, fontSize: 36, fontWeight: 600, letterSpacing: "-0.04em", color: COLORS.ink, marginTop: 4 }}>
                    Chennai → Singapore
                  </div>
                </div>
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: 12, marginTop: 26, padding: "16px 0", borderTop: `1px solid ${COLORS.line}`, borderBottom: `1px dashed ${COLORS.line}` }}>
                <PlaneTakeoff size={19} color={COLORS.accent} strokeWidth={1.8} />
                <span style={{ fontFamily: FONT.mono, fontSize: 15, color: COLORS.muted }}>MAA 08:40</span>
                <span style={{ flex: 1, height: 1, background: COLORS.line, position: "relative" }}>
                  <span style={{ position: "absolute", left: "55%", top: -3, width: 6, height: 6, borderRadius: 99, background: COLORS.accent }} />
                </span>
                <span style={{ fontFamily: FONT.mono, fontSize: 15, color: COLORS.muted }}>SIN 11:55</span>
              </div>

              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", marginTop: 20 }}>
                <div>
                  <div style={{ fontFamily: FONT.mono, fontSize: 10, letterSpacing: "0.14em", color: COLORS.faint }}>CONFIRMATION</div>
                  <div style={{ fontFamily: FONT.mono, fontSize: 24, color: COLORS.ink, marginTop: 4 }}>
                    {content.result?.code ?? "AT-4821"}
                  </div>
                </div>
                <div style={{ textAlign: "right" }}>
                  <div style={{ fontFamily: FONT.mono, fontSize: 10, letterSpacing: "0.14em", color: COLORS.faint }}>TOTAL</div>
                  <div style={{ fontFamily: FONT.mono, fontSize: 24, color: COLORS.accent2, marginTop: 4 }}>
                    {content.approval?.price ?? "₹18,420"}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );

  return (
    <SceneCanvas scene={scene}>
      <SceneBackdrop variant="spotlight" />
      <div
        style={{
          display: "flex",
          flexDirection: portrait ? "column" : "row",
          gap: portrait ? 30 : 56,
          height: portrait ? "auto" : "100%",
        }}
      >
        <div style={{ width: portrait ? "100%" : 460, flexShrink: 0 }}>
          <Eyebrow delay={0.08}>{content.eyebrow ?? "06 — IN PRACTICE"}</Eyebrow>
          <div style={{ marginTop: 14 }}>
            <KineticHeadline
              delay={0.2}
              size={portrait ? 58 : 56}
              lineHeight={1.04}
              lines={[
                { parts: [{ text: content.title ?? "Book the cheapest flight." }] },
              ]}
            />
          </div>
          <TamilLine delay={0.42} size={portrait ? 21 : 22} style={{ marginTop: 14 }}>
            {content.subline}
          </TamilLine>

          <div style={{ marginTop: 18 }}>
            <Pill icon={<CircleDot size={12} strokeWidth={2} />} accent style={{ fontSize: 10 }}>
              {content.goal ?? "Book the cheapest flight"}
            </Pill>
          </div>

          <div style={{ marginTop: portrait ? 20 : 30, display: "flex", flexDirection: "column" }}>
            {log.map((item, i) => {
              const active = seconds >= item.at - 0.05;
              const current = logActive === i;
              const p = riseIn(frame, fps, 0.55 + i * 0.1, 0.4);
              return (
                <div
                  key={item.key}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 12,
                    height: portrait ? 42 : 54,
                    borderBottom: `1px solid ${COLORS.line}66`,
                    opacity: p * (active ? 1 : 0.42),
                  }}
                >
                  <span
                    style={{
                      width: 22,
                      height: 22,
                      borderRadius: 99,
                      border: `1px solid ${active ? COLORS.accent : COLORS.line}`,
                      background: active && !current ? COLORS.accent : "transparent",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    {active && !current ? <Check size={11} color={COLORS.accentInk} strokeWidth={3} /> : current ? <span style={{ width: 5, height: 5, borderRadius: 99, background: COLORS.accent, boxShadow: `0 0 0 3px ${COLORS.accent}22` }} /> : null}
                  </span>
                  <span style={{ fontFamily: FONT.mono, fontSize: portrait ? 10 : 11, letterSpacing: "0.12em", color: active ? COLORS.ink : COLORS.muted, width: portrait ? 84 : 92 }}>
                    {item.key}
                  </span>
                  <span style={{ fontFamily: FONT.sans, fontSize: portrait ? 13 : 14, color: active ? COLORS.muted : COLORS.faint, flex: 1 }}>
                    {item.detail}
                  </span>
                  <span style={{ fontFamily: FONT.mono, fontSize: 9, color: current ? COLORS.accent : COLORS.faint }}>
                    {current ? "RUNNING" : active ? "DONE" : "WAIT"}
                  </span>
                </div>
              );
            })}
          </div>

          {!portrait ? (
            <div style={{ marginTop: 24, display: "flex", alignItems: "center", gap: 10, opacity: riseIn(frame, fps, 1, 0.6) }}>
              <Sparkles size={13} color={COLORS.accent} strokeWidth={1.8} />
              <MonoLabel size={10} color={COLORS.faint}>
                ONE GOAL · SEVERAL STEPS · ZERO BABYSITTING
              </MonoLabel>
            </div>
          ) : null}
        </div>

        <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center" }}>
          {browser}
        </div>
      </div>
    </SceneCanvas>
  );
}
