import { DEFAULT_COLOR_SCHEME, type ColorScheme } from "./types";

const HEX6 = /^#[0-9A-Fa-f]{6}$/;

export function isHex6(value: unknown): value is string {
  return typeof value === "string" && HEX6.test(value);
}

export function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  if (!isHex6(hex)) return null;
  return {
    r: parseInt(hex.slice(1, 3), 16),
    g: parseInt(hex.slice(3, 5), 16),
    b: parseInt(hex.slice(5, 7), 16),
  };
}

export function withAlpha(hex: string, alpha: number): string {
  const rgb = hexToRgb(hex);
  if (!rgb) return hex;
  const a = Math.max(0, Math.min(1, alpha));
  return `rgba(${rgb.r},${rgb.g},${rgb.b},${a})`;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

/** Lighten (amount>0) or darken (amount<0) a hex color toward white/black. */
export function shade(hex: string, amount: number): string {
  const rgb = hexToRgb(hex);
  if (!rgb) return hex;
  const t = clamp01(amount > 0 ? amount : -amount);
  const target = amount > 0 ? 255 : 0;
  const mix = (c: number) => Math.round(c + (target - c) * t);
  const toHex = (c: number) => Math.min(255, Math.max(0, c)).toString(16).padStart(2, "0");
  return `#${toHex(mix(rgb.r))}${toHex(mix(rgb.g))}${toHex(mix(rgb.b))}`.toUpperCase();
}

/**
 * Resolve a partial/legacy scheme into a complete one.
 * Missing accentSoft/accentLine are derived from accent so tints always match.
 */
export function resolveColorScheme(
  input?: Partial<ColorScheme> | null,
): ColorScheme {
  const accent = isHex6(input?.accent) ? input.accent : DEFAULT_COLOR_SCHEME.accent;
  const accent2 = isHex6(input?.accent2) ? input.accent2 : shade(accent, 0.18);
  return {
    accent,
    accent2,
    accentSoft:
      typeof input?.accentSoft === "string" && input.accentSoft.trim()
        ? input.accentSoft
        : withAlpha(accent, 0.12),
    accentLine:
      typeof input?.accentLine === "string" && input.accentLine.trim()
        ? input.accentLine
        : withAlpha(accent, 0.42),
    bg: isHex6(input?.bg) ? input.bg : DEFAULT_COLOR_SCHEME.bg,
    panel: isHex6(input?.panel) ? input.panel : DEFAULT_COLOR_SCHEME.panel,
    surface: isHex6(input?.surface) ? input.surface : DEFAULT_COLOR_SCHEME.surface,
    line: isHex6(input?.line) ? input.line : DEFAULT_COLOR_SCHEME.line,
    ink: isHex6(input?.ink) ? input.ink : DEFAULT_COLOR_SCHEME.ink,
    muted: isHex6(input?.muted) ? input.muted : DEFAULT_COLOR_SCHEME.muted,
  };
}

/** Validate unknown API input; returns a full scheme or null when absent. */
export function parseColorScheme(value: unknown): ColorScheme | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return resolveColorScheme(value as Partial<ColorScheme>);
}

export interface ColorPreset {
  id: string;
  label: string;
  scheme: ColorScheme;
}

function preset(
  id: string,
  label: string,
  accent: string,
  opts: Partial<ColorScheme> = {},
): ColorPreset {
  return {
    id,
    label,
    scheme: resolveColorScheme({ accent, ...opts }),
  };
}

/** Curated starting points. Neutrals are tinted to sit well with each accent. */
export const COLOR_PRESETS: ColorPreset[] = [
  preset("emerald", "Emerald Studio", "#10B981", {
    accent2: "#34D399",
    bg: "#101413",
    panel: "#171D1A",
    surface: "#202824",
    line: "#303A34",
  }),
  preset("royal", "Royal Violet", "#8B5CF6", {
    accent2: "#A78BFA",
    bg: "#121016",
    panel: "#1B1724",
    surface: "#262033",
    line: "#382F4A",
  }),
  preset("azure", "Azure Blue", "#3B82F6", {
    accent2: "#60A5FA",
    bg: "#0F1419",
    panel: "#161E28",
    surface: "#1F2A38",
    line: "#2E3D50",
  }),
  preset("sunset", "Sunset Amber", "#F59E0B", {
    accent2: "#FBBF24",
    bg: "#161310",
    panel: "#211C17",
    surface: "#2D2620",
    line: "#42382E",
  }),
  preset("rose", "Rose Pop", "#F43F5E", {
    accent2: "#FB7185",
    bg: "#171114",
    panel: "#22181C",
    surface: "#2E2126",
    line: "#452F38",
  }),
  preset("teal", "Lagoon Teal", "#14B8A6", {
    accent2: "#2DD4BF",
    bg: "#0E1514",
    panel: "#16201E",
    surface: "#1F2D2A",
    line: "#2E423D",
  }),
];

/** Build a scheme from a single accent (neutrals stay at studio defaults). */
export function schemeFromAccent(accent: string): ColorScheme {
  return resolveColorScheme({ accent });
}
