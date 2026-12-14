import React, { useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  Database,
  FolderTree,
  Gauge,
  HardDrive,
  Languages,
  RefreshCw,
  Save,
  Server,
  SlidersHorizontal,
  Sparkles,
  TriangleAlert,
  XCircle,
} from "lucide-react";
import type { Aspect } from "../../shared/types";
import type { ProviderId, ProviderStatus, StudioSettings } from "../lib/api";
import { api } from "../lib/api";
import { usePolling } from "../lib/hooks";
import { aspectDims, aspectLabel } from "../lib/format";
import { useToast } from "../components/Toast";
import {
  Button,
  Field,
  Panel,
  SectionLabel,
  Select,
  cx,
} from "../components/ui";

const WHISPER_MODELS = [
  { value: "tiny", label: "tiny — fastest, unreliable Tamil" },
  { value: "base", label: "base — quick draft" },
  { value: "small", label: "small — recommended" },
  { value: "medium", label: "medium — slower, more accurate" },
  { value: "large-v3", label: "large-v3 — best, heavy" },
];

const ASPECTS: Aspect[] = ["16:9", "9:16", "1:1"];

function SettingRow({
  label,
  value,
  tone = "muted",
}: {
  label: string;
  value: React.ReactNode;
  tone?: "muted" | "accent" | "danger";
}) {
  return (
    <div className="flex items-center gap-3 border-b border-line/40 py-2 last:border-0">
      <span className="w-[150px] shrink-0 text-[11px] text-muted">{label}</span>
      <span
        className={cx(
          "min-w-0 flex-1 break-words font-mono text-[10px]",
          tone === "accent" ? "text-accent" : tone === "danger" ? "text-danger" : "text-muted",
        )}
      >
        {value}
      </span>
    </div>
  );
}

function RuntimeDot({ ok }: { ok: boolean | undefined }) {
  return (
    <span
      className={cx(
        "h-1.5 w-1.5 rounded-full",
        ok === undefined ? "bg-faint" : ok ? "bg-accent" : "bg-danger",
      )}
    />
  );
}

function ProviderRow({ provider }: { provider: ProviderStatus }) {
  return (
    <div className="flex items-center gap-2.5 rounded-lg border border-line/60 bg-[#111614] px-3 py-2">
      {provider.configured ? (
        <CheckCircle2 size={13} className="shrink-0 text-accent" />
      ) : (
        <XCircle size={13} className="shrink-0 text-faint" />
      )}
      <span className="text-[11px] text-ink">{provider.label}</span>
      <span
        className={cx(
          "ml-auto font-mono text-[8px] uppercase tracking-[0.12em]",
          provider.configured ? "text-accent" : "text-faint",
        )}
      >
        {provider.configured ? "configured" : "no key"}
      </span>
    </div>
  );
}

export function SettingsPage() {
  const settings = usePolling(api.settings, 0);
  const health = usePolling(api.health, 30000);
  const toast = useToast();

  const [form, setForm] = useState<StudioSettings | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (settings.data) setForm(settings.data);
  }, [settings.data]);

  const dirty = useMemo(() => {
    if (!form || !settings.data) return false;
    return JSON.stringify(form) !== JSON.stringify(settings.data);
  }, [form, settings.data]);

  const providers = health.data?.providers ?? [];
  const providerOptions = useMemo(() => {
    const options: { value: ProviderId; label: string }[] = [
      { value: "auto", label: "Auto — first configured provider" },
    ];
    for (const provider of providers) {
      options.push({ value: provider.id, label: provider.label });
    }
    if (form && !options.some((option) => option.value === form.llmProvider)) {
      options.push({ value: form.llmProvider, label: `${form.llmProvider} (not available)` });
    }
    return options;
  }, [providers, form]);

  const update = <K extends keyof StudioSettings>(key: K, value: StudioSettings[K]) => {
    setForm((current) => (current ? { ...current, [key]: value } : current));
  };

  const save = async () => {
    if (!form || !dirty) return;
    setSaving(true);
    try {
      const updated = await api.patchSettings(form);
      setForm(updated);
      settings.setData(updated);
      toast.push({ title: "Settings saved", description: "Applied to the next job.", tone: "success" });
    } catch (error) {
      toast.push({
        title: "Could not save settings",
        description: error instanceof Error ? error.message : String(error),
        tone: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  const activeProvider =
    health.data?.activeProvider && health.data.activeProvider !== "auto"
      ? (providers.find((provider) => provider.id === health.data?.activeProvider)?.label ??
        health.data.activeProvider)
      : "Local heuristic (no model)";

  return (
    <div className="mx-auto w-full max-w-[1180px] px-6 py-7 lg:px-9">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <SectionLabel color="text-accent">Studio / Settings</SectionLabel>
          <h1 className="mt-2 text-[30px] font-semibold tracking-[-0.035em] text-ink">Settings</h1>
          <p className="mt-1.5 max-w-xl text-[13px] leading-relaxed text-muted">
            Transcription, rendering, and optional model copy. These defaults are stored in SQLite
            and apply to new jobs.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            icon={<RefreshCw size={13} className={settings.loading ? "animate-spin" : ""} />}
            onClick={() => {
              void settings.refresh();
              void health.refresh();
            }}
          >
            Reload
          </Button>
          <Button
            variant="primary"
            size="sm"
            icon={<Save size={13} />}
            loading={saving}
            disabled={!dirty}
            onClick={() => void save()}
          >
            Save settings
          </Button>
        </div>
      </div>

      {settings.error ? (
        <div className="mt-5 rounded-lg border border-danger/30 bg-danger/5 px-4 py-3 text-[12px] text-danger">
          {settings.error.message}
        </div>
      ) : null}

      <div className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,1fr)_330px]">
        <div className="space-y-5">
          <Panel className="p-5">
            <div className="flex items-center gap-2">
              <Languages size={15} className="text-accent" />
              <SectionLabel>Transcription</SectionLabel>
            </div>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <Field
                label="Whisper model"
                hint="faster-whisper downloads the model on first use. small is the practical default for Tamil."
              >
                <Select
                  value={form?.whisperModel ?? "small"}
                  onChange={(event) => update("whisperModel", event.target.value)}
                  disabled={!form}
                >
                  {WHISPER_MODELS.map((model) => (
                    <option key={model.value} value={model.value}>
                      {model.label}
                    </option>
                  ))}
                  {form && !WHISPER_MODELS.some((model) => model.value === form.whisperModel) ? (
                    <option value={form.whisperModel}>{form.whisperModel} — custom</option>
                  ) : null}
                </Select>
              </Field>
              <div className="rounded-lg border border-warn/25 bg-warn/5 p-3">
                <div className="flex gap-2">
                  <TriangleAlert size={13} className="mt-0.5 shrink-0 text-warn" />
                  <div className="text-[10px] leading-relaxed text-muted">
                    tiny frequently mangles Tamil script. Use it only to check that a recording has
                    speech, then re-run with small or larger. Analysis replaces the current
                    storyboard except for locked scenes.
                  </div>
                </div>
              </div>
            </div>
          </Panel>

          <Panel className="p-5">
            <div className="flex items-center gap-2">
              <SlidersHorizontal size={15} className="text-accent" />
              <SectionLabel>Rendering</SectionLabel>
            </div>
            <div className="mt-4 grid gap-5 sm:grid-cols-2">
              <Field
                label="Frame concurrency"
                hint="Remotion workers per render. More is faster but uses more memory; the queue still renders one project at a time."
              >
                <div className="flex items-center gap-2">
                  {[1, 2, 3, 4].map((value) => (
                    <button
                      key={value}
                      type="button"
                      disabled={!form}
                      onClick={() => update("renderConcurrency", value)}
                      className={cx(
                        "h-9 flex-1 rounded-lg border font-mono text-[12px] transition disabled:opacity-50",
                        form?.renderConcurrency === value
                          ? "border-accent/55 bg-accent/10 text-accent"
                          : "border-line bg-[#111614] text-muted hover:border-[#425049] hover:text-ink",
                      )}
                    >
                      {value}
                    </button>
                  ))}
                </div>
              </Field>
              <Field
                label="Default aspect"
                hint="Preselected when creating a project. Each project can still override it."
              >
                <div className="flex items-center gap-2">
                  {ASPECTS.map((aspect) => (
                    <button
                      key={aspect}
                      type="button"
                      disabled={!form}
                      onClick={() => update("defaultAspect", aspect)}
                      className={cx(
                        "h-9 flex-1 rounded-lg border px-2 text-left transition disabled:opacity-50",
                        form?.defaultAspect === aspect
                          ? "border-accent/55 bg-accent/10"
                          : "border-line bg-[#111614] hover:border-[#425049]",
                      )}
                    >
                      <span
                        className={cx(
                          "block font-mono text-[11px]",
                          form?.defaultAspect === aspect ? "text-accent" : "text-ink",
                        )}
                      >
                        {aspect}
                      </span>
                      <span className="mt-0.5 block font-mono text-[7px] uppercase tracking-[0.1em] text-faint">
                        {aspectDims(aspect).width}×{aspectDims(aspect).height}
                      </span>
                    </button>
                  ))}
                </div>
              </Field>
            </div>
            <div className="mt-4 rounded-lg border border-line/60 bg-[#111614] px-3 py-2.5 font-mono text-[9px] uppercase tracking-[0.08em] text-faint">
              Output · H.264 + AAC · faststart · {aspectLabel(form?.defaultAspect ?? "16:9")} default
            </div>
          </Panel>

          <Panel className="p-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles size={15} className="text-accent" />
                <SectionLabel>Model copy (optional)</SectionLabel>
              </div>
              <span className="font-mono text-[8px] uppercase tracking-[0.12em] text-faint">
                timing stays local
              </span>
            </div>
            <p className="mt-2.5 max-w-2xl text-[11px] leading-relaxed text-muted">
              The deterministic planner always builds scene windows and subtitles on this machine.
              A language model may only polish on-screen headings and supporting copy, and every
              response is validated before it is saved.
            </p>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <Field
                label="Provider"
                hint="Auto picks the first configured provider in this order: OpenAI, Anthropic, Gemini, Ollama."
              >
                <Select
                  value={form?.llmProvider ?? "auto"}
                  onChange={(event) => update("llmProvider", event.target.value as ProviderId)}
                  disabled={!form}
                >
                  {providerOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </Select>
              </Field>
              <div className="space-y-1.5">
                {providers.length ? (
                  providers.map((provider) => <ProviderRow key={provider.id} provider={provider} />)
                ) : (
                  <div className="rounded-lg border border-dashed border-line px-3 py-4 text-center text-[10px] text-faint">
                    {health.data ? "No model provider is configured." : "Checking providers…"}
                  </div>
                )}
              </div>
            </div>
            <div className="mt-4 rounded-lg border border-line/60 bg-[#0d1210] p-3">
              <div className="font-mono text-[8px] uppercase tracking-[0.14em] text-faint">
                Environment keys · .env
              </div>
              <div className="mt-2 grid gap-1 font-mono text-[9px] leading-relaxed text-muted sm:grid-cols-2">
                <span>OPENAI_API_KEY</span>
                <span>OPENAI_MODEL</span>
                <span>ANTHROPIC_API_KEY</span>
                <span>ANTHROPIC_MODEL</span>
                <span>GEMINI_API_KEY</span>
                <span>GEMINI_MODEL</span>
                <span>OLLAMA_HOST</span>
                <span>OLLAMA_MODEL</span>
              </div>
              <div className="mt-2 text-[10px] leading-relaxed text-faint">
                Restart the API after editing <span className="font-mono">.env</span>. Without a
                provider the studio remains fully usable with local heuristic copy.
              </div>
            </div>
          </Panel>
        </div>

        <div className="space-y-4">
          <Panel className="p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Server size={14} className="text-muted" />
                <SectionLabel>Runtime</SectionLabel>
              </div>
              <RuntimeDot ok={health.data ? true : health.error ? false : undefined} />
            </div>
            <div className="mt-3">
              <SettingRow
                label="Studio API"
                value={health.error ? health.error.message : health.data ? "online" : "checking…"}
                tone={health.error ? "danger" : health.data ? "accent" : "muted"}
              />
              <SettingRow
                label="FFmpeg"
                value={
                  health.data ? (health.data.ffmpeg ? "ready" : "missing") : "—"
                }
                tone={health.data?.ffmpeg === false ? "danger" : "muted"}
              />
              <SettingRow
                label="FFprobe"
                value={health.data ? (health.data.ffprobe ? "ready" : "missing") : "—"}
                tone={health.data?.ffprobe === false ? "danger" : "muted"}
              />
              <SettingRow
                label="Whisper"
                value={health.data ? (health.data.whisper ? "ready" : "missing") : "—"}
                tone={health.data?.whisper === false ? "danger" : "muted"}
              />
              <SettingRow
                label="SQLite"
                value={health.data ? (health.data.database ? "ready" : "missing") : "—"}
                tone={health.data?.database === false ? "danger" : "muted"}
              />
              <SettingRow label="Node" value={health.data?.node ?? "—"} />
              <SettingRow label="Studio version" value={health.data ? `v${health.data.version}` : "—"} />
              <SettingRow
                label="Active copy provider"
                value={activeProvider}
                tone={health.data?.activeProvider === "auto" ? "muted" : "accent"}
              />
            </div>
          </Panel>

          <Panel className="p-4">
            <div className="flex items-center gap-2">
              <FolderTree size={14} className="text-muted" />
              <SectionLabel>Storage</SectionLabel>
            </div>
            <div className="mt-3 space-y-2 font-mono text-[10px] leading-relaxed text-muted">
              <div className="flex items-center gap-2">
                <Database size={11} className="shrink-0 text-faint" />
                data/studio.db
              </div>
              <div className="flex items-center gap-2">
                <FolderTree size={11} className="shrink-0 text-faint" />
                projects/&lt;slug&gt;/
              </div>
              <div className="flex items-center gap-2">
                <HardDrive size={11} className="shrink-0 text-faint" />
                out/ · public/projects/
              </div>
              <div className="flex items-center gap-2">
                <Gauge size={11} className="shrink-0 text-faint" />
                fonts/ runtime font files
              </div>
            </div>
            <div className="mt-3 border-t border-line/60 pt-3 text-[10px] leading-relaxed text-faint">
              Everything is local. Deleting a project removes its database rows, recordings,
              storyboards, and rendered MP4s; the demo project is protected.
            </div>
          </Panel>

          <Panel className={cx("p-4", dirty ? "border-warn/30 bg-warn/5" : "border-line/60")}>
            <div className="flex items-start gap-2">
              {dirty ? (
                <TriangleAlert size={13} className="mt-0.5 shrink-0 text-warn" />
              ) : (
                <CheckCircle2 size={13} className="mt-0.5 shrink-0 text-accent" />
              )}
              <div className="text-[10px] leading-relaxed text-muted">
                {dirty
                  ? "Unsaved changes. Saving updates the defaults immediately; running jobs keep the settings they started with."
                  : "Settings are saved and match the database."}
              </div>
            </div>
          </Panel>
        </div>
      </div>
    </div>
  );
}
