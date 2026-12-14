import React from "react";
import { Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { COLORS, FONT } from "../theme";
import { riseIn } from "../lib/anim";

export function Eyebrow({
  children,
  delay = 0,
  color = COLORS.accent,
  dot = true,
  style,
}: {
  children: React.ReactNode;
  delay?: number;
  color?: string;
  dot?: boolean;
  style?: React.CSSProperties;
}) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = riseIn(frame, fps, delay, 0.4);
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 12,
        fontFamily: FONT.mono,
        fontSize: 16,
        fontWeight: 500,
        letterSpacing: "0.2em",
        textTransform: "uppercase",
        color,
        opacity: p,
        transform: `translateY(${(1 - p) * 8}px)`,
        ...style,
      }}
    >
      {dot ? (
        <span
          style={{
            width: 7,
            height: 7,
            borderRadius: 99,
            background: color,
            boxShadow: `0 0 0 4px ${color}1a`,
            flexShrink: 0,
          }}
        />
      ) : null}
      {children}
    </div>
  );
}

/**
 * A single line revealed from behind a mask. Works for Tamil and Latin.
 */
export function MaskLine({
  children,
  delay = 0,
  duration = 0.7,
  style,
  innerStyle,
}: {
  children: React.ReactNode;
  delay?: number;
  duration?: number;
  style?: React.CSSProperties;
  innerStyle?: React.CSSProperties;
}) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = interpolate(frame / fps, [delay, delay + duration], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.16, 1, 0.3, 1),
  });
  return (
    <div
      style={{
        overflow: "hidden",
        paddingBottom: "0.13em",
        marginBottom: "-0.13em",
        ...style,
      }}
    >
      <div
        style={{
          transform: `translateY(${(1 - p) * 112}%)`,
          opacity: interpolate(p, [0, 0.15], [0, 1], { extrapolateRight: "clamp" }),
          ...innerStyle,
        }}
      >
        {children}
      </div>
    </div>
  );
}

export interface HeadlinePart {
  text: string;
  accent?: boolean;
  dim?: boolean;
  serif?: boolean;
}

export interface HeadlineLine {
  parts: HeadlinePart[];
  size?: number;
  gap?: number;
}

export function splitParts(line: HeadlineLine) {
  return (
    <>
      {line.parts.map((part, i) => (
        <span
          key={i}
          style={{
            color: part.accent ? COLORS.accent : part.dim ? COLORS.muted : COLORS.ink,
            marginRight: line.gap ?? "0.22em",
            whiteSpace: "pre",
          }}
        >
          {part.text}
        </span>
      ))}
    </>
  );
}

export function KineticHeadline({
  lines,
  delay = 0,
  stagger = 0.09,
  style,
  lineStyle,
  size = 96,
  lineHeight = 1.02,
}: {
  lines: HeadlineLine[];
  delay?: number;
  stagger?: number;
  style?: React.CSSProperties;
  lineStyle?: React.CSSProperties;
  size?: number;
  lineHeight?: number;
}) {
  return (
    <div
      style={{
        fontFamily: FONT.sans,
        fontWeight: 600,
        fontSize: size,
        lineHeight,
        letterSpacing: "-0.047em",
        color: COLORS.ink,
        ...style,
      }}
    >
      {lines.map((line, i) => (
        <MaskLine
          key={i}
          delay={delay + i * stagger}
          innerStyle={{ fontSize: line.size ?? size, lineHeight }}
          style={{ ...lineStyle }}
        >
          {splitParts(line)}
        </MaskLine>
      ))}
    </div>
  );
}

export function TamilLine({
  children,
  delay = 0,
  size = 34,
  color = COLORS.muted,
  weight = 400,
  style,
  maxWidth,
  lineHeight = 1.55,
}: {
  children: React.ReactNode;
  delay?: number;
  size?: number;
  color?: string;
  weight?: number;
  style?: React.CSSProperties;
  maxWidth?: number;
  lineHeight?: number;
}) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = riseIn(frame, fps, delay, 0.55);
  return (
    <div
      style={{
        fontFamily: FONT.sans,
        fontSize: size,
        fontWeight: weight,
        lineHeight,
        color,
        maxWidth,
        opacity: p,
        transform: `translateY(${(1 - p) * 14}px)`,
        ...style,
      }}
    >
      {children}
    </div>
  );
}

export function Rule({
  delay = 0,
  width = "100%",
  color = COLORS.line,
  height = 1,
  style,
}: {
  delay?: number;
  width?: number | string;
  color?: string;
  height?: number;
  style?: React.CSSProperties;
}) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = riseIn(frame, fps, delay, 0.8);
  return (
    <div
      style={{
        width: typeof width === "number" ? width * p : width,
        height,
        background: color,
        transformOrigin: "left center",
        ...style,
      }}
    />
  );
}

export function MonoLabel({
  children,
  color = COLORS.muted,
  size = 15,
  style,
  delay = 0,
}: {
  children: React.ReactNode;
  color?: string;
  size?: number;
  style?: React.CSSProperties;
  delay?: number;
}) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = riseIn(frame, fps, delay, 0.4);
  return (
    <span
      style={{
        fontFamily: FONT.mono,
        fontSize: size,
        letterSpacing: "0.14em",
        textTransform: "uppercase",
        color,
        opacity: p,
        ...style,
      }}
    >
      {children}
    </span>
  );
}

export function AccentUnderline({
  delay = 0,
  width = 180,
  color = COLORS.accent,
  style,
}: {
  delay?: number;
  width?: number;
  color?: string;
  style?: React.CSSProperties;
}) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = interpolate(frame / fps, [delay, delay + 0.6], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.65, 0, 0.35, 1),
  });
  return (
    <div
      style={{
        height: 3,
        width: width * p,
        background: color,
        borderRadius: 99,
        ...style,
      }}
    />
  );
}

export function CheckMark({
  delay = 0,
  size = 28,
  color = COLORS.accent,
}: {
  delay?: number;
  size?: number;
  color?: string;
}) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = interpolate(frame / fps, [delay, delay + 0.5], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.bezier(0.16, 1, 0.3, 1),
  });
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <path
        d="M4 12.5 9.5 18 20 6.5"
        stroke={color}
        strokeWidth={2.4}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray={26}
        strokeDashoffset={26 * (1 - p)}
      />
    </svg>
  );
}
