import type { CSSProperties } from "react";
import type { ColorScheme } from "../shared/types";
import { resolveColorScheme, shade, withAlpha } from "../shared/colors";

export { withAlpha };

/**
 * Mutable palette. `applyColorScheme` rewrites these values at the start of
 * every `AgentTamilVideo` render, so all scenes (which read `COLORS.*` at
 * render time) pick up the project's scheme without prop drilling.
 * The studio shows one video at a time and renders run sequentially in fresh
 * pages, so a single active palette is safe here.
 */
export const COLORS = {
  bg: "#101413",
  panel: "#171D1A",
  surface: "#202824",
  line: "#303A34",
  ink: "#F5F5F5",
  muted: "#A1A1AA",
  dim: "rgba(245,245,245,0.54)",
  faint: "rgba(245,245,245,0.28)",
  ghost: "rgba(245,245,245,0.12)",
  accent: "#10B981",
  accent2: "#34D399",
  accentInk: "#052E23",
  accentSoft: "rgba(16,185,129,0.12)",
  accentLine: "rgba(16,185,129,0.42)",
  warn: "#FBBF24",
  danger: "#F87171",
  black: "#080B0A",
};

export type ResolvedColors = typeof COLORS;

export function applyColorScheme(input?: Partial<ColorScheme> | null): ResolvedColors {
  const s = resolveColorScheme(input);
  COLORS.bg = s.bg;
  COLORS.panel = s.panel;
  COLORS.surface = s.surface;
  COLORS.line = s.line;
  COLORS.ink = s.ink;
  COLORS.muted = s.muted;
  COLORS.accent = s.accent;
  COLORS.accent2 = s.accent2;
  COLORS.accentSoft = s.accentSoft;
  COLORS.accentLine = s.accentLine;
  COLORS.dim = withAlpha(s.ink, 0.54);
  COLORS.faint = withAlpha(s.ink, 0.28);
  COLORS.ghost = withAlpha(s.ink, 0.12);
  // Dark readable text on bright accent fills.
  COLORS.accentInk = shade(s.accent, -0.72);
  COLORS.black = shade(s.bg, -0.35);
  return COLORS;
}

export const FONT = {
  sans: 'Inter, "Noto Sans Tamil", system-ui, sans-serif',
  tamil: '"Noto Sans Tamil", Inter, system-ui, sans-serif',
  mono: '"JetBrains Mono", ui-monospace, monospace',
} as const;

/** Static text styles kept for compatibility; colors resolve via getters. */
export const TEXT = {
  eyebrow: {
    fontFamily: FONT.mono,
    fontSize: 17,
    fontWeight: 500,
    letterSpacing: "0.22em",
    textTransform: "uppercase",
    get color() {
      return COLORS.accent;
    },
  } as CSSProperties,
  micro: {
    fontFamily: FONT.mono,
    fontSize: 14,
    fontWeight: 400,
    letterSpacing: "0.12em",
    get color() {
      return COLORS.muted;
    },
  } as CSSProperties,
  body: {
    fontFamily: FONT.sans,
    fontSize: 25,
    fontWeight: 400,
    lineHeight: 1.55,
    get color() {
      return COLORS.muted;
    },
  } as CSSProperties,
  mono: {
    fontFamily: FONT.mono,
    fontSize: 18,
    fontWeight: 400,
    letterSpacing: "0.02em",
    get color() {
      return COLORS.muted;
    },
  } as CSSProperties,
} as const;

export const LANDSCAPE = { width: 1920, height: 1080, padX: 96, padY: 78 };
export const PORTRAIT = { width: 1080, height: 1920, padX: 72, padY: 120 };

export function layoutFor(width: number, height: number) {
  return height > width ? PORTRAIT : LANDSCAPE;
}

export const EASE_OUT = [0.16, 1, 0.3, 1] as const;
export const EASE_IN_OUT = [0.65, 0, 0.35, 1] as const;

export function headlineSize(portrait: boolean, scale = 1): number {
  return (portrait ? 82 : 104) * scale;
}
