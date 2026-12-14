import React, { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  AudioLines,
  Check,
  Clapperboard,
  FileText,
  Monitor,
  Smartphone,
  Sparkles,
  Square,
  UploadCloud,
  Wand2,
} from "lucide-react";
import type { Aspect, ColorScheme, Language } from "../../shared/types";
import { COLOR_PRESETS } from "../../shared/colors";
import { ColorSchemePicker } from "../components/ColorSchemePicker";
import { api } from "../lib/api";
import { usePolling } from "../lib/hooks";
import { aspectDims, formatDuration } from "../lib/format";
import { useToast } from "../components/Toast";
import {
  Button,
  Field,
  Input,
  Panel,
  SectionLabel,
  Select,
  Textarea,
  cx,
} from "../components/ui";

const ASPECTS: { value: Aspect; label: string; detail: string; icon: React.ReactNode }[] = [
  { value: "16:9", label: "Landscape", detail: "1920 × 1080 · YouTube", icon: <Monitor size={16} /> },
  { value: "9:16", label: "Portrait", detail: "1080 × 1920 · Shorts", icon: <Smartphone size={16} /> },
  { value: "1:1", label: "Square", detail: "1080 × 1080 · feed", icon: <Square size={16} /> },
];

const LANGUAGES: { value: Language; label: string }[] = [
  { value: "ta", label: "Tamil — தமிழ்" },
  { value: "ta-en", label: "Tamil + English code-switching" },
  { value: "en", label: "English" },
];

function estimateNarration(script: string): number {
  const words = script.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return 0;
  const tamil = words.filter((word) => /[\u0B80-\u0BFF]/.test(word)).length;
  const latin = words.length - tamil;
  const seconds = tamil / 2.25 + latin / 2.7;
  return Math.round(seconds * 1000);
}

export function NewProjectPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const settings = usePolling(api.settings, 0);
  const [title, setTitle] = useState("");
  const [topic, setTopic] = useState("");
  const [description, setDescription] = useState("");
  const [script, setScript] = useState("");
  const [language, setLanguage] = useState<Language>("ta");
  const [aspect, setAspect] = useState<Aspect>("16:9");
  const [fps, setFps] = useState(30);
  const [planNow, setPlanNow] = useState(true);
  const [colorScheme, setColorScheme] = useState<ColorScheme>({ ...COLOR_PRESETS[0].scheme });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [aspectTouched, setAspectTouched] = useState(false);

  useEffect(() => {
    if (!aspectTouched && settings.data?.defaultAspect) {
      setAspect(settings.data.defaultAspect);
    }
  }, [settings.data, aspectTouched]);

  const scriptWords = useMemo(
    () => script.trim().split(/\s+/).filter(Boolean).length,
    [script],
  );
  const estimateMs = useMemo(() => estimateNarration(script), [script]);
  const canSubmit = title.trim().length > 0;
  const dims = aspectDims(aspect);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!canSubmit || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const created = await api.createProject({
        title: title.trim(),
        topic: topic.trim() || title.trim(),
        description: description.trim() || undefined,
        language,
        aspect,
        fps,
        script: script.trim() || undefined,
        colorScheme,
      });
      const id = created.project.id;
      let planned = false;
      if (planNow && script.trim()) {
        try {
          await api.storyboard(id, false);
          planned = true;
        } catch (planError) {
          toast.push({
            title: "Project created, storyboard did not run",
            description: planError instanceof Error ? planError.message : String(planError),
            tone: "error",
          });
        }
      }
      toast.push({
        title: planned ? "Project created and storyboarded" : "Project created",
        description: planned
          ? "Review the scenes, then upload a voice-over when it is ready."
          : "Next: upload a voice-over or plan from the script.",
        tone: "success",
      });
      navigate(`/projects/${id}`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-[1320px] px-6 py-7 lg:px-9">
      <Link
        to="/projects"
        className="inline-flex items-center gap-1.5 text-[11px] text-muted transition hover:text-ink"
      >
        <ArrowLeft size={13} /> Projects
      </Link>
      <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
        <div>
          <SectionLabel color="text-accent">Studio / New project</SectionLabel>
          <h1 className="mt-2 text-[30px] font-semibold tracking-[-0.035em] text-ink">
            Start a Tamil explainer
          </h1>
          <p className="mt-1.5 max-w-xl text-[13px] leading-relaxed text-muted">
            Give the project a clear topic. Upload the recording in the next step, or let the
            planner time the storyboard from a script.
          </p>
        </div>
      </div>

      <form onSubmit={submit} className="mt-6 grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-5">
          <Panel className="p-5">
            <SectionLabel>01 — Brief</SectionLabel>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <Field label="Project title" hint="Shown in the studio and on the stage.">
                <Input
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  placeholder="What is an AI Agent?"
                  maxLength={140}
                  autoFocus
                  required
                />
              </Field>
              <Field
                label="Topic"
                optional
                hint="Used as the accent line and search metadata."
              >
                <Input
                  value={topic}
                  onChange={(event) => setTopic(event.target.value)}
                  placeholder="AI agents explained for students"
                  maxLength={240}
                />
              </Field>
            </div>
            <Field
              label="Description"
              optional
              className="mt-4"
              hint="A sentence for the intro card and project list. Keep it concrete."
            >
              <Textarea
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="A 60-second Tamil explainer about what an AI agent is and how the observe–think–act loop works."
                rows={3}
                maxLength={1000}
              />
            </Field>
          </Panel>

          <Panel className="p-5">
            <div className="flex items-center justify-between">
              <SectionLabel>02 — Format</SectionLabel>
              <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-faint">
                {dims.width} × {dims.height} · {fps} fps
              </span>
            </div>
            <div className="mt-4 grid gap-2 sm:grid-cols-3">
              {ASPECTS.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => {
                    setAspect(item.value);
                    setAspectTouched(true);
                  }}
                  className={cx(
                    "flex flex-col items-start gap-2 rounded-lg border px-3.5 py-3 text-left transition",
                    aspect === item.value
                      ? "border-accent/55 bg-accent/8"
                      : "border-line bg-[#111614] hover:border-[#405047]",
                  )}
                >
                  <span
                    className={cx(
                      "flex h-7 w-7 items-center justify-center rounded-md border",
                      aspect === item.value
                        ? "border-accent/40 bg-accent/10 text-accent"
                        : "border-line text-muted",
                    )}
                  >
                    {item.icon}
                  </span>
                  <span className="text-[12px] font-medium text-ink">{item.label}</span>
                  <span className="font-mono text-[9px] uppercase tracking-[0.08em] text-faint">
                    {item.detail}
                  </span>
                </button>
              ))}
            </div>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <Field label="Language">
                <Select value={language} onChange={(event) => setLanguage(event.target.value as Language)}>
                  {LANGUAGES.map((item) => (
                    <option key={item.value} value={item.value}>
                      {item.label}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Frame rate" hint="30 fps is the default for YouTube and Shorts.">
                <Select value={fps} onChange={(event) => setFps(Number(event.target.value))}>
                  <option value={30}>30 fps</option>
                  <option value={25}>25 fps</option>
                  <option value={24}>24 fps</option>
                  <option value={60}>60 fps</option>
                </Select>
              </Field>
            </div>
          </Panel>

          <Panel className="p-5">
            <div className="flex items-center justify-between">
              <SectionLabel>03 — Script</SectionLabel>
              <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-faint">
                {scriptWords} words {estimateMs ? `· ~${formatDuration(estimateMs)}` : ""}
              </span>
            </div>
            <Field
              label="Narration script"
              optional
              className="mt-4"
              hint="Tamil, Tamil + English, or English. If you skip this, upload the voice-over first; Whisper will write the transcript and cues."
            >
              <Textarea
                value={script}
                onChange={(event) => setScript(event.target.value)}
                placeholder={
                  "ஒரு AI Agent-னா என்ன? சும்மா பதில் சொல்லும் chatbot இல்ல — அது observe, think, act loop-ல வேலை செய்யும்."
                }
                rows={9}
                maxLength={20000}
                className="font-tamil"
              />
            </Field>
            <label className="mt-4 flex cursor-pointer items-start gap-2.5 rounded-lg border border-line bg-[#111614] px-3.5 py-3">
              <input
                type="checkbox"
                checked={planNow}
                onChange={(event) => setPlanNow(event.target.checked)}
                disabled={!script.trim()}
                className="mt-0.5 h-3.5 w-3.5 rounded border-line bg-surface accent-accent disabled:opacity-40"
              />
              <span>
                <span className="block text-[12px] text-ink">Plan the storyboard right away</span>
                <span className="mt-0.5 block text-[11px] leading-relaxed text-faint">
                  Uses the local heuristic planner — no API key. You can re-plan later, with an LLM
                  if one is configured.
                </span>
              </span>
            </label>
          </Panel>

          <Panel className="p-5">
            <SectionLabel>04 — Colour</SectionLabel>
            <div className="mt-4">
              <ColorSchemePicker value={colorScheme} onChange={setColorScheme} />
            </div>
          </Panel>

          {error ? (
            <div className="rounded-lg border border-danger/35 bg-danger/8 px-4 py-3 text-[12px] text-danger">
              {error}
            </div>
          ) : null}

          <div className="flex items-center justify-between gap-3 pb-2">
            <Link to="/projects">
              <Button variant="ghost" icon={<ArrowLeft size={14} />}>
                Cancel
              </Button>
            </Link>
            <Button
              type="submit"
              variant="primary"
              loading={submitting}
              disabled={!canSubmit}
              icon={<ArrowRight size={15} />}
            >
              {submitting
                ? planNow && script.trim()
                  ? "Creating + planning…"
                  : "Creating…"
                : "Create project"}
            </Button>
          </div>
        </div>

        <aside className="space-y-4">
          <Panel className="overflow-hidden">
            <div className="relative border-b border-line/60 bg-[#121815] px-4 py-4">
              <div
                className="absolute inset-0 opacity-40"
                style={{
                  backgroundImage:
                    "linear-gradient(rgba(48,58,52,0.35) 1px, transparent 1px), linear-gradient(90deg, rgba(48,58,52,0.35) 1px, transparent 1px)",
                  backgroundSize: "24px 24px",
                }}
              />
              <div className="relative flex items-center justify-between">
                <SectionLabel color="text-accent">Draft</SectionLabel>
                <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-faint">
                  {aspect} · {fps} fps
                </span>
              </div>
              <div className="relative mt-3 truncate text-[15px] font-medium text-ink">
                {title.trim() || "Untitled project"}
              </div>
              <div className="relative mt-1 line-clamp-2 text-[11px] leading-relaxed text-muted">
                {description.trim() || topic.trim() || "A Tamil explainer for curious builders."}
              </div>
            </div>
            <div className="grid grid-cols-3 divide-x divide-line/60">
              {[
                { label: "Scenes", value: "—" },
                { label: "Length", value: estimateMs ? formatDuration(estimateMs) : "—" },
                { label: "Audio", value: "next" },
              ].map((item) => (
                <div key={item.label} className="px-3 py-2.5 text-center">
                  <div className="font-mono text-[8px] uppercase tracking-[0.12em] text-faint">
                    {item.label}
                  </div>
                  <div className="mt-1 text-[12px] text-ink">{item.value}</div>
                </div>
              ))}
            </div>
          </Panel>

          <Panel className="p-4">
            <SectionLabel>What happens next</SectionLabel>
            <div className="mt-4 space-y-3.5">
              {[
                {
                  icon: <UploadCloud size={14} />,
                  title: "Upload the voice-over",
                  detail: "WAV, MP3, M4A, or even a video. FFmpeg extracts a canonical WAV.",
                },
                {
                  icon: <AudioLines size={14} />,
                  title: "Analyze with Whisper",
                  detail: "Word timestamps become subtitle cues. Tamil is preserved.",
                },
                {
                  icon: <Wand2 size={14} />,
                  title: "Edit the storyboard",
                  detail: "Change copy, lock scenes you like, and re-plan the rest.",
                },
                {
                  icon: <Clapperboard size={14} />,
                  title: "Render an MP4",
                  detail: "Preview in the browser, then queue a 1920 × 1080 H.264 render.",
                },
              ].map((step) => (
                <div key={step.title} className="flex items-start gap-2.5">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded border border-line bg-[#121815] text-muted">
                    {step.icon}
                  </span>
                  <div>
                    <div className="text-[11px] font-medium text-ink">{step.title}</div>
                    <div className="mt-0.5 text-[10px] leading-relaxed text-faint">{step.detail}</div>
                  </div>
                </div>
              ))}
            </div>
          </Panel>

          <Panel className="border-line/60 p-4">
            <SectionLabel>Good input</SectionLabel>
            <ul className="mt-3 space-y-2 text-[11px] leading-relaxed text-muted">
              {[
                "One idea per scene; the planner prefers 3–8 second beats.",
                "Keep English technical terms in English: AI, Agent, model, tool.",
                "Numbers and names are spoken slower — write them as they sound.",
                "No music under the voice-over in v1; keep speech dominant.",
              ].map((tip) => (
                <li key={tip} className="flex gap-2">
                  <Check size={12} className="mt-0.5 shrink-0 text-accent" />
                  <span>{tip}</span>
                </li>
              ))}
            </ul>
          </Panel>
        </aside>
      </form>
    </div>
  );
}
