import React, { useState } from "react";
import { Check, ChevronDown, ChevronUp, Palette, RotateCcw } from "lucide-react";
import type { ColorScheme } from "../../shared/types";
import { COLOR_PRESETS, resolveColorScheme, shade, withAlpha } from "../../shared/colors";
import { Button, SectionLabel, cx } from "./ui";

const WELLS: { key: keyof ColorScheme; label: string }[] = [
  { key: "accent", label: "Accent" },
  { key: "accent2", label: "Accent 2" },
  { key: "bg", label: "Background" },
  { key: "panel", label: "Panel" },
  { key: "surface", label: "Surface" },
  { key: "line", label: "Border" },
  { key: "ink", label: "Text" },
  { key: "muted", label: "Muted" },
];

function isPresetMatch(scheme: ColorScheme, preset: ColorScheme): boolean {
  return (
    scheme.accent.toUpperCase() === preset.accent.toUpperCase() &&
    scheme.bg.toUpperCase() === preset.bg.toUpperCase()
  );
}

export function ColorSchemePicker({
  value,
  onChange,
}: {
  value: ColorScheme;
  onChange: (scheme: ColorScheme) => void;
}) {
  const [advanced, setAdvanced] = useState(false);
  const scheme = resolveColorScheme(value);

  const setAccent = (accent: string) => {
    onChange(
      resolveColorScheme({
        ...scheme,
        accent,
        accent2: shade(accent, 0.16),
        accentSoft: withAlpha(accent, 0.12),
        accentLine: withAlpha(accent, 0.42),
      }),
    );
  };

  const setField = (key: keyof ColorScheme, hex: string) => {
    onChange(resolveColorScheme({ ...scheme, [key]: hex }));
  };

  return (
    <div className="space-y-4">
      <div>
        <SectionLabel>Colour palette</SectionLabel>
        <div className="mt-2 text-[11px] leading-relaxed text-faint">
          Applies to the preview and every render of this project. Existing MP4s keep their
          colours.
        </div>
      </div>

      {/* Presets */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {COLOR_PRESETS.map((preset) => {
          const active = isPresetMatch(scheme, preset.scheme);
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => onChange({ ...preset.scheme })}
              className={cx(
                "group rounded-lg border p-2 text-left transition",
                active
                  ? "border-accent/55 bg-accent/8"
                  : "border-line bg-[#111614] hover:border-[#425049]",
              )}
            >
              <span
                className="flex h-9 items-center gap-1 rounded-md px-1.5"
                style={{ background: preset.scheme.bg }}
              >
                <span
                  className="h-4 w-4 rounded-sm"
                  style={{ background: preset.scheme.accent }}
                />
                <span
                  className="h-4 w-4 rounded-sm"
                  style={{ background: preset.scheme.accent2 }}
                />
                <span
                  className="h-4 flex-1 rounded-sm"
                  style={{ background: preset.scheme.panel }}
                />
                {active ? (
                  <Check size={12} style={{ color: preset.scheme.accent }} />
                ) : null}
              </span>
              <span className="mt-1.5 block text-[10px] font-medium text-ink">
                {preset.label}
              </span>
              <span className="block font-mono text-[8px] uppercase tracking-[0.08em] text-faint">
                {preset.scheme.accent}
              </span>
            </button>
          );
        })}
      </div>

      {/* Custom accent */}
      <div className="flex flex-wrap items-center gap-3 rounded-lg border border-line/70 bg-[#111614] px-3 py-2.5">
        <label className="flex cursor-pointer items-center gap-2.5">
          <input
            type="color"
            value={scheme.accent}
            onChange={(event) => setAccent(event.target.value)}
            className="h-8 w-10 cursor-pointer rounded border border-line bg-transparent p-0.5"
            aria-label="Custom accent colour"
          />
          <span className="text-[11px] font-medium text-ink">Custom accent</span>
        </label>
        <input
          value={scheme.accent}
          onChange={(event) => {
            const v = event.target.value.trim();
            if (/^#[0-9A-Fa-f]{6}$/.test(v)) setAccent(v);
          }}
          onBlur={(event) => {
            const v = event.target.value.trim();
            if (!/^#[0-9A-Fa-f]{6}$/.test(v)) onChange(schemeFromAccentSafe(scheme));
          }}
          className="h-8 w-[104px] rounded-md border border-line bg-[#0d1210] px-2 font-mono text-[11px] uppercase text-muted outline-none focus:border-accent/50"
          aria-label="Accent hex value"
          spellCheck={false}
        />
        <button
          type="button"
          onClick={() => setAdvanced((v) => !v)}
          className="ml-auto inline-flex items-center gap-1 text-[11px] text-muted transition hover:text-ink"
        >
          <Palette size={12} />
          All colours
          {advanced ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
        </button>
      </div>

      {advanced ? (
        <div className="grid grid-cols-4 gap-2">
          {WELLS.map((well) => (
            <label
              key={well.key}
              className="flex cursor-pointer flex-col items-center gap-1.5 rounded-lg border border-line/70 bg-[#111614] px-2 py-2.5 text-center transition hover:border-[#425049]"
            >
              <input
                type="color"
                value={scheme[well.key]}
                onChange={(event) =>
                  well.key === "accent"
                    ? setAccent(event.target.value)
                    : setField(well.key, event.target.value)
                }
                className="h-8 w-10 cursor-pointer rounded border border-line bg-transparent p-0.5"
                aria-label={well.label}
              />
              <span className="text-[9px] font-medium text-muted">{well.label}</span>
              <span className="font-mono text-[8px] uppercase text-faint">
                {scheme[well.key]}
              </span>
            </label>
          ))}
        </div>
      ) : null}

      {/* Live mini preview */}
      <div
        className="overflow-hidden rounded-lg border"
        style={{ borderColor: scheme.line, background: scheme.bg }}
      >
        <div className="flex items-center gap-2 px-3 pt-3">
          <span
            className="flex h-5 w-5 items-center justify-center rounded"
            style={{ background: scheme.accentSoft, color: scheme.accent }}
          >
            <Palette size={11} />
          </span>
          <span
            className="font-mono text-[9px] uppercase tracking-[0.16em]"
            style={{ color: scheme.accent }}
          >
            Preview
          </span>
          <span
            className="ml-auto rounded px-1.5 py-0.5 font-mono text-[8px] uppercase tracking-[0.1em]"
            style={{ background: scheme.accent, color: shade(scheme.accent, -0.72) }}
          >
            Play
          </span>
        </div>
        <div className="px-3 pb-1 pt-2">
          <div
            className="truncate text-[15px] font-semibold tracking-[-0.02em]"
            style={{ color: scheme.ink }}
          >
            AI Agent-னா என்ன?
          </div>
          <div className="mt-0.5 truncate text-[11px]" style={{ color: scheme.muted }}>
            Observe · Think · Act loop — subtitles and cards follow this palette.
          </div>
        </div>
        <div className="m-3 mt-2 grid grid-cols-3 gap-2">
          {["Observe", "Think", "Act"].map((label, i) => (
            <div
              key={label}
              className="rounded-md border px-2 py-2"
              style={{
                background: i === 1 ? scheme.accentSoft : scheme.panel,
                borderColor: i === 1 ? scheme.accentLine : scheme.line,
              }}
            >
              <div
                className="font-mono text-[8px] uppercase tracking-[0.12em]"
                style={{ color: i === 1 ? scheme.accent : scheme.muted }}
              >
                {label}
              </div>
              <div className="mt-1 h-1 rounded-full" style={{ background: scheme.line }}>
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${[45, 80, 60][i]}%`,
                    background: i === 1 ? scheme.accent : scheme.accent2,
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="flex items-center justify-between">
        <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-faint">
          accent {scheme.accent} · accent2 {scheme.accent2}
        </span>
        <Button
          variant="ghost"
          size="sm"
          icon={<RotateCcw size={12} />}
          onClick={() => onChange({ ...COLOR_PRESETS[0].scheme })}
        >
          Reset palette
        </Button>
      </div>
    </div>
  );
}

function schemeFromAccentSafe(scheme: ColorScheme): ColorScheme {
  return resolveColorScheme(scheme);
}
