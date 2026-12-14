import React from "react";
import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import {
  BrainCircuit,
  Check,
  Code2,
  Compass,
  Eye,
  FolderClosed,
  Globe2,
  Inbox,
  LockKeyhole,
  Mail,
  MousePointer2,
  Search,
  ShieldCheck,
  Sparkles,
  Terminal,
  Wrench,
} from "lucide-react";
import type { BrowserRow, ToolItem } from "../../shared/types";
import { COLORS, FONT , withAlpha } from "../theme";
import { riseIn, springIn, typewriter } from "../lib/anim";

export function Card({
  children,
  style,
  accent = false,
  delay = 0,
  distance = 26,
}: {
  children: React.ReactNode;
  style?: React.CSSProperties;
  accent?: boolean;
  delay?: number;
  distance?: number;
}) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = riseIn(frame, fps, delay, 0.55);
  return (
    <div
      style={{
        background: accent ? `linear-gradient(180deg, ${withAlpha(COLORS.accent, 0.08)}, ${withAlpha(COLORS.panel, 0.96)})` : COLORS.panel,
        border: `1px solid ${accent ? COLORS.accentLine : COLORS.line}`,
        borderRadius: 24,
        boxShadow: "0 30px 90px -45px rgba(0,0,0,0.9)",
        opacity: p,
        transform: `translateY(${(1 - p) * distance}px)`,
        position: "relative",
        ...style,
      }}
    >
      <div
        style={{
          position: "absolute",
          inset: 0,
          borderRadius: 24,
          background: "linear-gradient(180deg, rgba(255,255,255,0.035), transparent 24%)",
          pointerEvents: "none",
        }}
      />
      {children}
    </div>
  );
}

export function Pill({
  children,
  icon,
  accent = false,
  style,
}: {
  children: React.ReactNode;
  icon?: React.ReactNode;
  accent?: boolean;
  style?: React.CSSProperties;
}) {
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 9,
        padding: "9px 15px",
        borderRadius: 999,
        border: `1px solid ${accent ? COLORS.accentLine : COLORS.line}`,
        background: accent ? COLORS.accentSoft : "rgba(255,255,255,0.025)",
        color: accent ? COLORS.accent2 : COLORS.muted,
        fontFamily: FONT.mono,
        fontSize: 13,
        letterSpacing: "0.12em",
        textTransform: "uppercase",
        whiteSpace: "nowrap",
        ...style,
      }}
    >
      {icon}
      {children}
    </span>
  );
}

export function ChatCard({
  user,
  assistant,
  footer,
  badge,
  width = 610,
  delay = 0,
  dim = false,
  style,
}: {
  user: string;
  assistant: string[];
  footer?: string;
  badge?: string;
  width?: number;
  delay?: number;
  dim?: boolean;
  style?: React.CSSProperties;
}) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const enter = springIn(frame, fps, delay, { damping: 24, stiffness: 115 });
  const opacity = interpolate(enter, [0, 0.5], [0, 1], { extrapolateRight: "clamp" });
  const typed = typewriter(user, frame, fps, delay + 0.55, 30);
  return (
    <div
      style={{
        width,
        borderRadius: 26,
        border: `1px solid ${COLORS.line}`,
        background: `linear-gradient(180deg, ${COLORS.panel} 0%, ${COLORS.surface} 100%)`,
        boxShadow: "0 40px 110px -50px rgba(0,0,0,1)",
        transform: `translateY(${(1 - enter) * 40}px) scale(${0.97 + enter * 0.03})`,
        opacity,
        filter: dim ? "saturate(0.55) brightness(0.72)" : undefined,
        overflow: "hidden",
        ...style,
      }}
    >
      <div
        style={{
          height: 62,
          borderBottom: `1px solid ${COLORS.line}`,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "0 24px",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div
            style={{
              width: 28,
              height: 28,
              borderRadius: 8,
              background: COLORS.accentSoft,
              border: `1px solid ${COLORS.accentLine}`,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Sparkles size={14} color={COLORS.accent} strokeWidth={1.8} />
          </div>
          <span style={{ fontFamily: FONT.mono, fontSize: 13, letterSpacing: "0.12em", color: COLORS.muted }}>
            ASSISTANT
          </span>
          <span style={{ width: 4, height: 4, borderRadius: 99, background: COLORS.line }} />
          <span style={{ fontFamily: FONT.mono, fontSize: 12, color: COLORS.faint }}>text-only</span>
        </div>
        <div style={{ display: "flex", gap: 6 }}>
          {[0, 1, 2].map((i) => (
            <span key={i} style={{ width: 5, height: 5, borderRadius: 99, background: COLORS.line }} />
          ))}
        </div>
      </div>

      <div style={{ padding: "28px 26px 24px" }}>
        <div style={{ display: "flex", justifyContent: "flex-end" }}>
          <div
            style={{
              maxWidth: 340,
              borderRadius: "18px 18px 4px 18px",
              background: COLORS.surface,
              border: `1px solid ${COLORS.line}`,
              padding: "15px 18px",
              fontFamily: FONT.sans,
              fontSize: 20,
              lineHeight: 1.4,
              color: COLORS.ink,
            }}
          >
            {typed.value}
            {!typed.done ? (
              <span style={{ color: COLORS.accent, marginLeft: 2 }}>▍</span>
            ) : null}
          </div>
        </div>

        <div style={{ display: "flex", gap: 12, marginTop: 26 }}>
          <div
            style={{
              width: 30,
              height: 30,
              borderRadius: 9,
              border: `1px solid ${COLORS.accentLine}`,
              background: COLORS.accentSoft,
              flexShrink: 0,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Sparkles size={14} color={COLORS.accent} strokeWidth={1.8} />
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 11 }}>
            {assistant.map((line, i) => {
              const p = riseIn(frame, fps, delay + 1.25 + i * 0.28, 0.38);
              const isHead = i === 0;
              return (
                <div
                  key={line}
                  style={{
                    fontFamily: FONT.sans,
                    fontSize: isHead ? 20 : 18,
                    lineHeight: 1.45,
                    color: isHead ? COLORS.ink : COLORS.muted,
                    opacity: p,
                    transform: `translateY(${(1 - p) * 8}px)`,
                    whiteSpace: "nowrap",
                  }}
                >
                  {line}
                </div>
              );
            })}
          </div>
        </div>

        {footer ? (
          <div
            style={{
              marginTop: 24,
              paddingTop: 16,
              borderTop: `1px dashed ${COLORS.line}`,
              fontFamily: FONT.mono,
              fontSize: 12,
              letterSpacing: "0.12em",
              textTransform: "uppercase",
              color: COLORS.faint,
              opacity: riseIn(frame, fps, delay + 2.4, 0.4),
            }}
          >
            {footer}
          </div>
        ) : null}
      </div>

      {badge ? (
        <div
          style={{
            position: "absolute",
            top: 16,
            right: 18,
            padding: "6px 10px",
            borderRadius: 6,
            border: `1px solid ${COLORS.warn}55`,
            background: "rgba(251,191,36,0.08)",
            color: COLORS.warn,
            fontFamily: FONT.mono,
            fontSize: 10,
            letterSpacing: "0.16em",
          }}
        >
          {badge}
        </div>
      ) : null}
    </div>
  );
}

export function BrowserWindow({
  query,
  rows,
  width = 980,
  delay = 0,
  activeRow = -1,
  showTags = false,
  queryStart = 0.5,
  compact = false,
}: {
  query: string;
  rows: BrowserRow[];
  width?: number;
  delay?: number;
  activeRow?: number;
  showTags?: boolean;
  queryStart?: number;
  compact?: boolean;
}) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const enter = springIn(frame, fps, delay, { damping: 26, stiffness: 105 });
  const typed = typewriter(query, frame, fps, delay + queryStart, compact ? 44 : 34);
  const rowH = compact ? 74 : 96;
  return (
    <div
      style={{
        width,
        borderRadius: 22,
        border: `1px solid ${COLORS.line}`,
        background: "#0C110F",
        boxShadow: "0 50px 120px -50px rgba(0,0,0,1)",
        opacity: interpolate(enter, [0, 0.6], [0, 1], { extrapolateRight: "clamp" }),
        transform: `translateY(${(1 - enter) * 34}px) scale(${0.97 + enter * 0.03})`,
        overflow: "hidden",
      }}
    >
      <div
        style={{
          height: compact ? 46 : 54,
          background: COLORS.panel,
          borderBottom: `1px solid ${COLORS.line}`,
          display: "flex",
          alignItems: "center",
          padding: "0 18px",
          gap: 12,
        }}
      >
        <div style={{ display: "flex", gap: 6 }}>
          {["#3A4640", "#3A4640", "#3A4640"].map((c, i) => (
            <span key={i} style={{ width: 9, height: 9, borderRadius: 99, background: c }} />
          ))}
        </div>
        <div
          style={{
            flex: 1,
            height: compact ? 28 : 32,
            borderRadius: 7,
            border: `1px solid ${COLORS.line}`,
            background: "#111714",
            display: "flex",
            alignItems: "center",
            padding: "0 12px",
            gap: 8,
            fontFamily: FONT.mono,
            fontSize: compact ? 11 : 13,
            color: COLORS.faint,
          }}
        >
          <LockKeyhole size={11} color={COLORS.accent} strokeWidth={2} />
          flights.agent.tamil / search
          <span style={{ marginLeft: "auto", color: COLORS.accent }}>●</span>
        </div>
      </div>

      <div style={{ padding: compact ? 18 : 24 }}>
        <div
          style={{
            height: compact ? 44 : 56,
            borderRadius: 12,
            border: `1px solid ${activeRow >= 0 ? COLORS.accentLine : COLORS.line}`,
            background: "#111714",
            display: "flex",
            alignItems: "center",
            padding: "0 15px",
            gap: 11,
          }}
        >
          <Search size={compact ? 15 : 18} color={COLORS.accent} strokeWidth={2} />
          <span
            style={{
              fontFamily: FONT.sans,
              fontSize: compact ? 15 : 18,
              color: COLORS.ink,
              whiteSpace: "nowrap",
              overflow: "hidden",
            }}
          >
            {typed.value}
            {!typed.done ? <span style={{ color: COLORS.accent }}>▍</span> : null}
          </span>
          <span
            style={{
              marginLeft: "auto",
              padding: compact ? "5px 9px" : "7px 12px",
              borderRadius: 6,
              background: COLORS.accent,
              color: COLORS.accentInk,
              fontFamily: FONT.mono,
              fontSize: compact ? 10 : 11,
              fontWeight: 600,
              letterSpacing: "0.08em",
            }}
          >
            SEARCH
          </span>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            margin: compact ? "16px 0 9px" : "20px 0 12px",
          }}
        >
          <span
            style={{
              fontFamily: FONT.mono,
              fontSize: compact ? 10 : 12,
              letterSpacing: "0.12em",
              color: COLORS.muted,
              textTransform: "uppercase",
            }}
          >
            Chennai → Singapore · Fri, 14 Mar
          </span>
          <span style={{ fontFamily: FONT.mono, fontSize: compact ? 10 : 11, color: COLORS.accent }}>
            CHEAPEST ↑
          </span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: compact ? 7 : 9 }}>
          {rows.slice(0, 3).map((row, i) => {
            const p = riseIn(frame, fps, delay + queryStart + 0.9 + i * 0.16, 0.4);
            const active = i === activeRow;
            return (
              <div
                key={row.airline}
                style={{
                  height: rowH,
                  borderRadius: 12,
                  border: `1px solid ${active ? COLORS.accentLine : COLORS.line}`,
                  background: active ? `linear-gradient(90deg, ${withAlpha(COLORS.accent, 0.1)}, ${withAlpha(COLORS.accent, 0.02)})` : COLORS.surface,
                  display: "flex",
                  alignItems: "center",
                  padding: compact ? "0 14px" : "0 17px",
                  gap: compact ? 12 : 15,
                  opacity: p,
                  transform: `translateY(${(1 - p) * 10}px)`,
                  position: "relative",
                }}
              >
                <div
                  style={{
                    width: compact ? 34 : 42,
                    height: compact ? 34 : 42,
                    borderRadius: 10,
                    background: active ? COLORS.accent : COLORS.surface,
                    border: `1px solid ${active ? COLORS.accent : COLORS.line}`,
                    color: active ? COLORS.accentInk : COLORS.muted,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontFamily: FONT.mono,
                    fontSize: compact ? 11 : 13,
                    fontWeight: 600,
                  }}
                >
                  {row.airline.slice(0, 2).toUpperCase()}
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
                  <span
                    style={{
                      fontFamily: FONT.sans,
                      fontSize: compact ? 15 : 19,
                      fontWeight: 500,
                      color: COLORS.ink,
                    }}
                  >
                    {row.airline}
                  </span>
                  <span
                    style={{
                      fontFamily: FONT.mono,
                      fontSize: compact ? 10 : 12,
                      color: COLORS.muted,
                      letterSpacing: "0.04em",
                    }}
                  >
                    {row.time} · non-stop
                  </span>
                </div>
                <div style={{ marginLeft: "auto", textAlign: "right", display: "flex", alignItems: "center", gap: 12 }}>
                  {showTags && row.tag ? (
                    <span
                      style={{
                        padding: "5px 8px",
                        borderRadius: 5,
                        background: COLORS.accentSoft,
                        border: `1px solid ${COLORS.accentLine}`,
                        fontFamily: FONT.mono,
                        fontSize: 9,
                        letterSpacing: "0.1em",
                        color: COLORS.accent,
                        whiteSpace: "nowrap",
                      }}
                    >
                      {row.tag}
                    </span>
                  ) : null}
                  <span
                    style={{
                      fontFamily: FONT.mono,
                      fontSize: compact ? 16 : 21,
                      fontWeight: 500,
                      color: active ? COLORS.ink : COLORS.muted,
                      fontVariantNumeric: "tabular-nums",
                    }}
                  >
                    {row.price}
                  </span>
                  {active ? (
                    <span
                      style={{
                        width: 20,
                        height: 20,
                        borderRadius: 99,
                        background: COLORS.accent,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <Check size={12} color={COLORS.accentInk} strokeWidth={3} />
                    </span>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function AgentCursor({
  x,
  y,
  opacity = 1,
  label,
  click = 0,
  style,
}: {
  x: number;
  y: number;
  opacity?: number;
  label?: string;
  click?: number;
  style?: React.CSSProperties;
}) {
  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y,
        opacity,
        transform: `translate(-4px, -2px) scale(${1 + (1 - click) * 0.02})`,
        zIndex: 40,
        pointerEvents: "none",
        ...style,
      }}
    >
      {click > 0 && click < 1 ? (
        <div
          style={{
            position: "absolute",
            left: -18,
            top: -18,
            width: 46,
            height: 46,
            borderRadius: 99,
            border: `2px solid ${COLORS.accent}`,
            opacity: (1 - click) * 0.8,
            transform: `scale(${0.4 + click * 1.4})`,
          }}
        />
      ) : null}
      <svg width="27" height="34" viewBox="0 0 27 34" fill="none">
        <path
          d="M2 2v23.5l6.1-5.4 4.1 9.9 4.6-1.9-4.1-9.6h8.5L2 2Z"
          fill={COLORS.ink}
          stroke="#0A0E0C"
          strokeWidth="2"
          strokeLinejoin="round"
        />
      </svg>
      {label ? (
        <div
          style={{
            position: "absolute",
            left: 28,
            top: 26,
            padding: "5px 8px",
            borderRadius: 5,
            background: COLORS.accent,
            color: COLORS.accentInk,
            fontFamily: FONT.mono,
            fontSize: 9,
            fontWeight: 600,
            letterSpacing: "0.12em",
            whiteSpace: "nowrap",
          }}
        >
          {label}
        </div>
      ) : null}
    </div>
  );
}

export function ApprovalCard({
  title,
  detail,
  price,
  action,
  note,
  width = 620,
  delay = 0,
  approved = false,
  showButtons = true,
}: {
  title: string;
  detail: string;
  price?: string;
  action?: string;
  note?: string;
  width?: number;
  delay?: number;
  approved?: boolean;
  showButtons?: boolean;
}) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = springIn(frame, fps, delay, { damping: 25, stiffness: 110 });
  const check = springIn(frame, fps, delay + 0.8, { damping: 18, stiffness: 180 });
  return (
    <Card
      accent
      style={{
        width,
        padding: 30,
        transform: `translateY(${(1 - p) * 34}px) scale(${0.97 + p * 0.03})`,
        opacity: p,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <ShieldCheck size={17} color={COLORS.accent} strokeWidth={1.8} />
        <span
          style={{
            fontFamily: FONT.mono,
            fontSize: 12,
            letterSpacing: "0.18em",
            color: COLORS.accent,
            textTransform: "uppercase",
          }}
        >
          {approved ? "APPROVED" : action ?? "APPROVAL REQUIRED"}
        </span>
        <span style={{ marginLeft: "auto", width: 6, height: 6, borderRadius: 99, background: approved ? COLORS.accent : COLORS.warn, boxShadow: `0 0 0 4px ${approved ? COLORS.accent : COLORS.warn}18` }} />
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: 16, marginTop: 22 }}>
        <div
          style={{
            width: 46,
            height: 46,
            borderRadius: 12,
            border: `1px solid ${COLORS.line}`,
            background: COLORS.surface,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {approved ? <Check size={24} color={COLORS.accent} strokeWidth={2.4} /> : <Mail size={21} color={COLORS.muted} strokeWidth={1.7} />}
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
          <span style={{ fontFamily: FONT.sans, fontSize: 28, fontWeight: 550, letterSpacing: "-0.03em", color: COLORS.ink }}>
            {title}
          </span>
          <span style={{ fontFamily: FONT.sans, fontSize: 16, color: COLORS.muted }}>{detail}</span>
        </div>
      </div>

      {price ? (
        <div style={{ display: "flex", alignItems: "baseline", gap: 10, marginTop: 22 }}>
          <span style={{ fontFamily: FONT.mono, fontSize: 40, fontWeight: 500, letterSpacing: "-0.04em", color: COLORS.ink, fontVariantNumeric: "tabular-nums" }}>
            {price}
          </span>
          <span style={{ fontFamily: FONT.mono, fontSize: 11, color: COLORS.faint, letterSpacing: "0.1em" }}>TOTAL</span>
        </div>
      ) : null}

      {showButtons ? (
        <div style={{ display: "flex", gap: 10, marginTop: 24 }}>
          <div
            style={{
              flex: 1,
              height: 48,
              borderRadius: 10,
              border: `1px solid ${COLORS.line}`,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontFamily: FONT.sans,
              fontSize: 15,
              color: COLORS.muted,
            }}
          >
            Edit
          </div>
          <div
            style={{
              flex: 1,
              height: 48,
              borderRadius: 10,
              background: approved ? COLORS.accent : COLORS.ink,
              color: COLORS.accentInk,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 9,
              fontFamily: FONT.sans,
              fontSize: 15,
              fontWeight: 600,
              transform: `scale(${1 - Math.sin(Math.PI * Math.min(1, check)) * 0.03})`,
            }}
          >
            {approved ? <Check size={17} color={COLORS.accentInk} strokeWidth={2.8} /> : null}
            {approved ? "Approved" : "Approve"}
          </div>
        </div>
      ) : null}

      {note ? (
        <div
          style={{
            marginTop: 18,
            paddingTop: 14,
            borderTop: `1px solid ${COLORS.line}`,
            fontFamily: FONT.mono,
            fontSize: 11,
            letterSpacing: "0.06em",
            color: COLORS.faint,
          }}
        >
          {note}
        </div>
      ) : null}
    </Card>
  );
}

export function AgentHub({
  size = 176,
  label = "AGENT",
  sub = "running",
  delay = 0,
}: {
  size?: number;
  label?: string;
  sub?: string;
  delay?: number;
}) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = springIn(frame, fps, delay, { damping: 20, stiffness: 120 });
  const pulse = 0.5 + Math.sin(frame / 9) * 0.5;
  return (
    <div style={{ width: size, opacity: p, transform: `scale(${0.9 + p * 0.1})`, textAlign: "center" }}>
      <div
        style={{
          width: size,
          height: size,
          borderRadius: 34,
          border: `1px solid ${COLORS.accentLine}`,
          background: `linear-gradient(180deg, ${withAlpha(COLORS.accent, 0.14)}, ${COLORS.panel} 72%)`,
          position: "relative",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          boxShadow: `0 0 70px -18px ${COLORS.accent}55`,
        }}
      >
        <div
          style={{
            position: "absolute",
            inset: 14,
            borderRadius: 24,
            border: `1px solid ${COLORS.line}`,
          }}
        />
        <div
          style={{
            width: 52,
            height: 52,
            borderRadius: 16,
            background: COLORS.accent,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            boxShadow: `0 0 0 ${6 + pulse * 5}px ${withAlpha(COLORS.accent, 0.06 + pulse * 0.04)}`,
          }}
        >
          <BrainCircuit size={27} color={COLORS.accentInk} strokeWidth={1.9} />
        </div>
      </div>
      <div style={{ marginTop: 12, fontFamily: FONT.mono, fontSize: 13, letterSpacing: "0.18em", color: COLORS.ink }}>
        {label}
      </div>
      <div style={{ fontFamily: FONT.mono, fontSize: 10, letterSpacing: "0.14em", color: COLORS.accent, marginTop: 4 }}>
        ● {sub}
      </div>
    </div>
  );
}

export function toolIcon(key: ToolItem["key"], size = 28, color: string = COLORS.ink) {
  const props = { size, color, strokeWidth: 1.7 };
  switch (key) {
    case "browser":
      return <Globe2 {...props} />;
    case "code":
      return <Code2 {...props} />;
    case "files":
      return <FolderClosed {...props} />;
    case "inbox":
      return <Inbox {...props} />;
    default:
      return <Wrench {...props} />;
  }
}

export function StepIcon({ index, active }: { index: number; active: boolean }) {
  return (
    <div
      style={{
        width: 30,
        height: 30,
        borderRadius: 99,
        border: `1px solid ${active ? COLORS.accent : COLORS.line}`,
        background: active ? COLORS.accent : "transparent",
        color: active ? COLORS.accentInk : COLORS.muted,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontFamily: FONT.mono,
        fontSize: 11,
        transition: "none",
      }}
    >
      {String(index + 1).padStart(2, "0")}
    </div>
  );
}

export const Icons = {
  eye: Eye,
  brain: BrainCircuit,
  cursor: MousePointer2,
  compass: Compass,
  terminal: Terminal,
  search: Search,
  check: Check,
  shield: ShieldCheck,
  memory: BrainCircuit,
  tools: Wrench,
};
