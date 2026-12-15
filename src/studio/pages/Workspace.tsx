import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { Player, type PlayerRef } from "@remotion/player";
import {
  AlertTriangle,
  ArrowLeft,
  AudioLines,
  CheckCircle2,
  ChevronRight,
  Clapperboard,
  Download,
  FileText,
  Film,
  FolderOpen,
  Layers3,
  ListVideo,
  Lock,
  Monitor,
  Play,
  Settings2,
  Sparkles,
  Smartphone,
  Square,
  Trash2,
  UploadCloud,
  Wand2,
  X,
} from "lucide-react";
import { AgentTamilVideo } from "../../remotion/Video";
import type {
  Aspect,
  ColorScheme,
  ProjectRecord,
  RenderJob,
  SceneRecord,
  Timeline,
} from "../../shared/types";
import { resolveColorScheme } from "../../shared/colors";
import { ColorSchemePicker } from "../components/ColorSchemePicker";
import { api } from "../lib/api";
import type { ProjectDetail, RenderRecord, StudioSettings } from "../lib/api";
import { usePolling } from "../lib/hooks";
import { aspectLabel, formatBytes, formatDuration, formatTimecode, relativeTime } from "../lib/format";
import { useToast } from "../components/Toast";
import { WaveformStrip } from "../components/WaveformStrip";
import { ErrorBoundary } from "../components/ErrorBoundary";
import { SceneInspector } from "../components/SceneInspector";
import {
  Button,
  ConfirmDialog,
  Divider,
  EmptyState,
  Field,
  IconButton,
  Input,
  Panel,
  Progress,
  SectionLabel,
  Select,
  StatusPill,
  Textarea,
  cx,
} from "../components/ui";

type Tab = "media" | "transcript" | "renders" | "project";

const TABS: { id: Tab; label: string; icon: React.ReactNode }[] = [
  { id: "media", label: "Media & analysis", icon: <AudioLines size={13} /> },
  { id: "transcript", label: "Transcript", icon: <ListVideo size={13} /> },
  { id: "renders", label: "Renders", icon: <Film size={13} /> },
  { id: "project", label: "Project", icon: <Settings2 size={13} /> },
];

const ASPECTS: { value: Aspect; label: string; icon: React.ReactNode }[] = [
  { value: "16:9", label: "16:9", icon: <Monitor size={12} /> },
  { value: "9:16", label: "9:16", icon: <Smartphone size={12} /> },
  { value: "1:1", label: "1:1", icon: <Square size={12} /> },
];

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function activeJobOf(jobs: RenderJob[], kind: RenderJob["kind"]): RenderJob | undefined {
  return jobs.find(
    (job) => job.kind === kind && (job.status === "queued" || job.status === "running"),
  );
}

function PlayerStage({
  timeline,
  subtitles,
  playerRef,
}: {
  timeline: Timeline;
  subtitles: boolean;
  playerRef: React.RefObject<PlayerRef>;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [available, setAvailable] = useState(900);

  useEffect(() => {
    const element = containerRef.current;
    if (!element) return;
    const observer = new ResizeObserver((entries) => {
      const width = entries[0]?.contentRect.width;
      if (width) setAvailable(width);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const ratio = timeline.width / timeline.height;
  const maxHeight = ratio < 1 ? 560 : 540;
  let width = Math.min(available, 1280);
  let height = width / ratio;
  if (height > maxHeight) {
    height = maxHeight;
    width = height * ratio;
  }

  return (
    <div ref={containerRef} className="flex w-full justify-center">
      <Player
        ref={playerRef}
        component={AgentTamilVideo}
        inputProps={{ timeline, subtitles }}
        durationInFrames={timeline.durationInFrames}
        fps={timeline.fps}
        compositionWidth={timeline.width}
        compositionHeight={timeline.height}
        style={{ width, height }}
        controls
        loop={false}
        clickToPlay
        doubleClickToFullscreen
        spaceKeyToPlayOrPause
        acknowledgeRemotionLicense
        className="remotion-player"
      />
    </div>
  );
}

function JobRow({ job }: { job: RenderJob }) {
  return (
    <div className="rounded-lg border border-line/70 bg-[#111614] p-3">
      <div className="flex items-center gap-2">
        <span
          className={cx(
            "h-1.5 w-1.5 rounded-full",
            job.status === "done"
              ? "bg-accent"
              : job.status === "error"
                ? "bg-danger"
                : job.status === "running"
                  ? "bg-warn animate-pulse"
                  : "bg-faint",
          )}
        />
        <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-muted">{job.kind}</span>
        <span className="ml-auto font-mono text-[9px] uppercase tracking-[0.1em] text-faint">
          {job.status === "running" ? `${Math.round(job.progress)}%` : job.status}
        </span>
      </div>
      <div className="mt-1.5 text-[11px] leading-relaxed text-muted">{job.message}</div>
      {job.status === "running" || job.status === "queued" ? (
        <Progress value={job.progress} className="mt-2" />
      ) : null}
      {job.error ? (
        <div className="mt-2 whitespace-pre-wrap rounded border border-danger/25 bg-danger/8 px-2 py-1.5 text-[10px] leading-relaxed text-danger">
          {job.error}
        </div>
      ) : null}
    </div>
  );
}

function MediaPanel({
  project,
  settings,
  activeAnalyze,
  projectJobs,
  uploading,
  analyzing,
  planning,
  model,
  onModelChange,
  useLlm,
  onUseLlmChange,
  llmAvailable,
  warnings,
  onUpload,
  onAnalyze,
  onStoryboard,
}: {
  project: ProjectRecord;
  settings: StudioSettings | null;
  activeAnalyze?: RenderJob;
  projectJobs: RenderJob[];
  uploading: boolean;
  analyzing: boolean;
  planning: boolean;
  model: string;
  onModelChange: (model: string) => void;
  useLlm: boolean;
  onUseLlmChange: (value: boolean) => void;
  llmAvailable: boolean;
  warnings: string[];
  onUpload: (file: File) => Promise<void>;
  onAnalyze: () => Promise<void>;
  onStoryboard: () => Promise<void>;
}) {
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const hasAudio = Boolean(project.voiceover);
  const hasScenes = project.status !== "draft";
  const hasSource = Boolean(project.script?.trim() || project.transcriptSegments?.length);

  const pick = () => inputRef.current?.click();

  const handleFile = async (file: File | null | undefined) => {
    if (!file) return;
    await onUpload(file);
    if (inputRef.current) inputRef.current.value = "";
  };

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1.15fr)_minmax(300px,0.85fr)]">
      <div className="space-y-4">
        <div>
          <div className="flex items-center justify-between">
            <SectionLabel>Voice-over</SectionLabel>
            <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-faint">
              {hasAudio ? formatDuration(project.voDurationMs) : "no audio"}
            </span>
          </div>
          <input
            ref={inputRef}
            type="file"
            accept="audio/*,video/*"
            className="hidden"
            onChange={(event) => void handleFile(event.target.files?.[0])}
          />
          {hasAudio ? (
            <div className="mt-2.5 rounded-lg border border-line bg-[#111614] p-3">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-md border border-accent/30 bg-accent/10 text-accent">
                  <AudioLines size={15} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-mono text-[11px] text-ink">
                    projects/{project.slug}/audio/voiceover.wav
                  </div>
                  <div className="mt-0.5 text-[10px] text-faint">
                    Canonical 48 kHz mono · {formatDuration(project.voDurationMs, true)} ·{" "}
                    {(project.voDurationMs / 1000 / 60).toFixed(1)} min
                  </div>
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<UploadCloud size={13} />}
                  loading={uploading}
                  onClick={pick}
                >
                  Replace
                </Button>
              </div>
              <div className="mt-2 text-[10px] leading-relaxed text-faint">
                Replacing the recording clears the transcript and every scene. Finished MP4s are kept.
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={pick}
              onDragOver={(event) => {
                event.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(event) => {
                event.preventDefault();
                setDragging(false);
                void handleFile(event.dataTransfer.files?.[0]);
              }}
              className={cx(
                "mt-2.5 flex w-full flex-col items-center justify-center rounded-lg border border-dashed px-4 py-8 text-center transition",
                dragging
                  ? "border-accent/60 bg-accent/8"
                  : "border-line bg-[#111614] hover:border-[#425049] hover:bg-[#141a17]",
              )}
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-muted">
                {uploading ? <AudioLines size={17} className="animate-pulse" /> : <UploadCloud size={17} />}
              </span>
              <span className="mt-2 text-[12px] font-medium text-ink">
                {uploading ? "Uploading and normalizing…" : "Drop a voice-over, or click to browse"}
              </span>
              <span className="mt-1 text-[10px] text-faint">
                WAV · MP3 · M4A · video files · up to 1 GB
              </span>
            </button>
          )}
        </div>

        <div className="rounded-lg border border-line/70 bg-[#111614] p-3">
          <div className="flex flex-wrap items-end gap-3">
            <Field label="Whisper model" className="min-w-[150px] flex-1">
              <Select
                value={model}
                onChange={(event) => onModelChange(event.target.value)}
                disabled={Boolean(activeAnalyze)}
              >
                <option value="tiny">tiny — fastest, noisy Tamil</option>
                <option value="base">base</option>
                <option value="small">small — recommended</option>
                <option value="medium">medium — slower</option>
                <option value="large-v3">large-v3 — best, heavy</option>
              </Select>
            </Field>
            <Button
              variant="primary"
              icon={<Sparkles size={14} />}
              loading={analyzing}
              disabled={!hasAudio || Boolean(activeAnalyze)}
              onClick={() => void onAnalyze()}
            >
              {activeAnalyze ? "Transcribing…" : "Transcribe & storyboard"}
            </Button>
          </div>
          <div className="mt-2 text-[10px] leading-relaxed text-faint">
            Whisper writes word-level timestamps for Tamil, then the deterministic planner builds
            scenes. Default in settings: {settings?.whisperModel ?? "small"}.
          </div>
        </div>

        <div className="rounded-lg border border-line/70 bg-[#111614] p-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <SectionLabel>Storyboard</SectionLabel>
              <div className="mt-1 text-[11px] leading-relaxed text-muted">
                {hasSource
                  ? "Re-plan from the transcript or script. Locked scenes survive."
                  : "Add a script or upload audio to build a storyboard."}
              </div>
            </div>
            <Button
              variant="secondary"
              size="sm"
              icon={<Wand2 size={13} />}
              loading={planning}
              disabled={!hasSource || Boolean(activeAnalyze)}
              onClick={() => void onStoryboard()}
            >
              Re-plan
            </Button>
          </div>
          <label className="mt-3 flex cursor-pointer items-start gap-2.5">
            <input
              type="checkbox"
              checked={useLlm}
              onChange={(event) => onUseLlmChange(event.target.checked)}
              disabled={!llmAvailable}
              className="mt-0.5 h-3.5 w-3.5 rounded border-line bg-surface accent-accent disabled:opacity-40"
            />
            <span className="text-[10px] leading-relaxed text-faint">
              {llmAvailable
                ? "Use the configured language model to polish on-screen copy. Timing always stays local."
                : "No LLM configured — the local heuristic writes copy. Add a key in Settings to enable model copy."}
            </span>
          </label>
          {warnings.length ? (
            <div className="mt-3 space-y-1 rounded border border-warn/25 bg-warn/8 px-2.5 py-2">
              {warnings.map((warning, index) => (
                <div key={index} className="flex gap-1.5 text-[10px] leading-relaxed text-warn">
                  <AlertTriangle size={11} className="mt-0.5 shrink-0" />
                  <span>{warning}</span>
                </div>
              ))}
            </div>
          ) : null}
        </div>
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <SectionLabel>Jobs</SectionLabel>
          <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-faint">
            {projectJobs.length} recent
          </span>
        </div>
        {projectJobs.length ? (
          <div className="space-y-2">
            {projectJobs.slice(0, 4).map((job) => (
              <JobRow key={job.id} job={job} />
            ))}
          </div>
        ) : (
          <div className="rounded-lg border border-dashed border-line px-3 py-6 text-center text-[11px] text-faint">
            No jobs yet. Upload a voice-over to begin.
          </div>
        )}

        <div className="rounded-lg border border-line/70 bg-[#111614] p-3">
          <SectionLabel>Source</SectionLabel>
          <div className="mt-2 space-y-2 text-[10px] text-muted">
            <div className="flex items-center justify-between">
              <span>Voice-over</span>
              <span className={hasAudio ? "text-accent" : "text-faint"}>{hasAudio ? "present" : "none"}</span>
            </div>
            <div className="flex items-center justify-between">
              <span>Transcript segments</span>
              <span className="font-mono text-muted">{project.transcriptSegments?.length ?? 0}</span>
            </div>
            <div className="flex items-center justify-between">
              <span>Words</span>
              <span className="font-mono text-muted">{project.transcript.length}</span>
            </div>
            <div className="flex items-center justify-between">
              <span>Script</span>
              <span className={project.script?.trim() ? "text-accent" : "text-faint"}>
                {project.script?.trim() ? `${project.script.trim().split(/\s+/).length} words` : "none"}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function TranscriptTab({
  project,
  timeline,
  onSeek,
}: {
  project: ProjectRecord;
  timeline: Timeline | null;
  onSeek: (seconds: number) => void;
}) {
  const segments = project.transcriptSegments ?? [];
  if (!segments.length) {
    return (
      <EmptyState
        icon={<ListVideo size={24} />}
        title="No transcript yet"
        description="Upload a voice-over and run Whisper. Script-only projects keep their narration in the scene inspector."
      />
    );
  }
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <SectionLabel>Whisper segments</SectionLabel>
        <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-faint">
          {segments.length} segments · {project.transcript.length} words
        </span>
      </div>
      <div className="divide-y divide-line/50 overflow-hidden rounded-lg border border-line/70">
        {segments.map((segment, index) => (
          <button
            key={index}
            type="button"
            onClick={() => onSeek(segment.start)}
            className="flex w-full items-start gap-3 px-3 py-2.5 text-left transition hover:bg-surface/40"
          >
            <span className="mt-0.5 w-[92px] shrink-0 font-mono text-[9px] text-faint">
              {formatTimecode(segment.start)}
              <span className="text-line"> → </span>
              {formatTimecode(segment.end)}
            </span>
            <span className="font-tamil text-[12px] leading-relaxed text-muted">{segment.text}</span>
          </button>
        ))}
      </div>

      {timeline?.cues.length ? (
        <>
          <div className="flex items-center justify-between">
            <SectionLabel>Subtitle cues</SectionLabel>
            <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-faint">
              {timeline.cues.length} cues · max 2 lines
            </span>
          </div>
          <div className="divide-y divide-line/50 overflow-hidden rounded-lg border border-line/70">
            {timeline.cues.map((cue) => (
              <button
                key={cue.id}
                type="button"
                onClick={() => onSeek(cue.globalStart)}
                className="flex w-full items-start gap-3 px-3 py-2 text-left transition hover:bg-surface/40"
              >
                <span className="mt-0.5 w-[76px] shrink-0 font-mono text-[9px] text-faint">
                  {formatTimecode(cue.globalStart)}
                </span>
                <span className="min-w-0 flex-1 font-tamil text-[11px] leading-relaxed text-muted">
                  {cue.lines?.length ? cue.lines.join(" / ") : cue.text}
                </span>
                <span className="shrink-0 font-mono text-[8px] uppercase tracking-[0.1em] text-faint">
                  S{cue.sceneIndex + 1}
                </span>
              </button>
            ))}
          </div>
        </>
      ) : null}
    </div>
  );
}

function RendersTab({
  renders,
  project,
  activeRender,
}: {
  renders: RenderRecord[];
  project: ProjectRecord;
  activeRender?: RenderJob;
}) {
  return (
    <div className="space-y-4">
      {activeRender ? (
        <div className="rounded-lg border border-accent/30 bg-accent/6 p-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-ink">Rendering {activeRender.message}</span>
            <span className="font-mono text-[10px] text-accent">{Math.round(activeRender.progress)}%</span>
          </div>
          <Progress value={activeRender.progress} className="mt-2" />
        </div>
      ) : null}

      {renders.length ? (
        <div className="grid gap-3 sm:grid-cols-2">
          {renders.map((render) => (
            <div key={render.id} className="overflow-hidden rounded-lg border border-line/70 bg-[#111614]">
              <video
                src={api.renderUrl(render)}
                controls
                preload="metadata"
                className="aspect-video w-full bg-black object-contain"
              />
              <div className="p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate font-mono text-[10px] text-ink">
                    {render.path.replace(/^out\//, "")}
                  </span>
                  <a
                    href={api.renderUrl(render)}
                    download
                    className="inline-flex items-center gap-1 text-[10px] text-accent transition hover:text-accent-2"
                  >
                    <Download size={12} /> MP4
                  </a>
                </div>
                <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 font-mono text-[9px] uppercase tracking-[0.08em] text-faint">
                  <span>
                    {render.width}×{render.height}
                  </span>
                  <span>{render.fps} fps</span>
                  <span>{formatDuration(render.durationMs)}</span>
                  <span>{formatBytes(render.sizeBytes)}</span>
                  <span>{relativeTime(render.createdAt)}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <EmptyState
          icon={<Film size={24} />}
          title="No renders yet"
          description={`Render ${project.aspect} from the button above. H.264 + AAC MP4s are written to out/ and copied into the project folder.`}
        />
      )}
    </div>
  );
}

function ProjectTab({
  project,
  saving,
  onSave,
  onDelete,
}: {
  project: ProjectRecord;
  saving: boolean;
  onSave: (patch: Partial<ProjectRecord>) => Promise<void>;
  onDelete: () => Promise<boolean>;
}) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const isDemo = project.slug === "demo";
  const [title, setTitle] = useState(project.title);
  const [topic, setTopic] = useState(project.topic);
  const [description, setDescription] = useState(project.description);
  const [script, setScript] = useState(project.script ?? "");
  const [aspect, setAspect] = useState<Aspect>(project.aspect);
  const [fps, setFps] = useState(project.fps);
  const [leadMs, setLeadMs] = useState(project.leadMs);
  const [tailMs, setTailMs] = useState(project.tailMs);
  const [subtitles, setSubtitles] = useState(project.subtitles);
  const [colorScheme, setColorScheme] = useState<ColorScheme>(() =>
    resolveColorScheme(project.colorScheme),
  );

  useEffect(() => {
    setTitle(project.title);
    setTopic(project.topic);
    setDescription(project.description);
    setScript(project.script ?? "");
    setAspect(project.aspect);
    setFps(project.fps);
    setLeadMs(project.leadMs);
    setTailMs(project.tailMs);
    setSubtitles(project.subtitles);
    setColorScheme(resolveColorScheme(project.colorScheme));
  }, [project.id]);

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Title">
            <Input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={140} />
          </Field>
          <Field label="Topic">
            <Input value={topic} onChange={(event) => setTopic(event.target.value)} maxLength={240} />
          </Field>
        </div>
        <Field label="Description">
          <Textarea
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            rows={2}
            maxLength={1000}
          />
        </Field>
        <Field
          label="Narration script"
          hint="Editing the script does not move existing scene windows. Re-plan afterwards to use it."
        >
          <Textarea
            value={script}
            onChange={(event) => setScript(event.target.value)}
            rows={6}
            maxLength={20000}
            className="font-tamil text-[12px]"
          />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Aspect">
            <Select value={aspect} onChange={(event) => setAspect(event.target.value as Aspect)}>
              <option value="16:9">16:9 — 1920 × 1080</option>
              <option value="9:16">9:16 — 1080 × 1920</option>
              <option value="1:1">1:1 — 1080 × 1080</option>
            </Select>
          </Field>
          <Field label="Frame rate">
            <Select value={fps} onChange={(event) => setFps(Number(event.target.value))}>
              <option value={30}>30 fps</option>
              <option value={25}>25 fps</option>
              <option value={24}>24 fps</option>
              <option value={60}>60 fps</option>
            </Select>
          </Field>
          <Field label="Lead-in (ms)" hint="Only used when scenes have no absolute windows.">
            <Input
              type="number"
              min={0}
              max={10000}
              value={leadMs}
              onChange={(event) => setLeadMs(Number(event.target.value))}
            />
          </Field>
          <Field label="Tail (ms)" hint="Extra room after the final narration.">
            <Input
              type="number"
              min={0}
              max={10000}
              value={tailMs}
              onChange={(event) => setTailMs(Number(event.target.value))}
            />
          </Field>
        </div>
        <div className="rounded-lg border border-line/70 bg-[#111614] p-3.5">
          <ColorSchemePicker value={colorScheme} onChange={setColorScheme} />
        </div>
        <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-line bg-[#111614] px-3 py-2.5">
          <input
            type="checkbox"
            checked={subtitles}
            onChange={(event) => setSubtitles(event.target.checked)}
            className="mt-0.5 h-3.5 w-3.5 rounded border-line bg-surface accent-accent"
          />
          <span>
            <span className="block text-[11px] text-ink">Burn Tamil subtitles</span>
            <span className="mt-0.5 block text-[10px] leading-relaxed text-faint">
              Two lines maximum, kept inside title-safe margins. SRT export is separate.
            </span>
          </span>
        </label>
        <div className="flex justify-end">
          <Button
            variant="primary"
            loading={saving}
            onClick={() =>
              void onSave({
                title: title.trim(),
                topic: topic.trim(),
                description,
                script,
                aspect,
                fps,
                leadMs,
                tailMs,
                subtitles,
                colorScheme,
              })
            }
            disabled={!title.trim() || !topic.trim()}
          >
            Save project
          </Button>
        </div>
      </div>
      <div className="space-y-3">
        <Panel className="p-4">
          <SectionLabel>Stored on disk</SectionLabel>
          <div className="mt-3 space-y-2 font-mono text-[10px] text-muted">
            <div className="break-all">projects/{project.slug}/</div>
            <div className="break-all">projects/{project.slug}/audio/voiceover.wav</div>
            <div className="break-all">projects/{project.slug}/storyboard/scenes.json</div>
            <div className="break-all">data/studio.db</div>
            <div className="break-all">out/ · rendered MP4s</div>
          </div>
        </Panel>
        <Panel className="border-warn/25 bg-warn/5 p-4">
          <div className="flex gap-2">
            <AlertTriangle size={14} className="mt-0.5 shrink-0 text-warn" />
            <div className="text-[10px] leading-relaxed text-muted">
              Changing aspect or frame rate affects the preview and the next render. Existing MP4s
              are never modified.
            </div>
          </div>
        </Panel>
        <Panel className="border-danger/30 bg-danger/5 p-4">
          <SectionLabel color="text-danger">Danger zone</SectionLabel>
          <p className="mt-2 text-[11px] leading-relaxed text-muted">
            {isDemo
              ? "The demo project is protected and cannot be deleted."
              : "Permanently delete this project, its scenes, jobs, recordings, and rendered MP4s. This cannot be undone."}
          </p>
          <Button
            variant="danger"
            size="sm"
            icon={<Trash2 size={13} />}
            disabled={isDemo}
            onClick={() => setConfirmDelete(true)}
            className="mt-3"
          >
            Delete project
          </Button>
        </Panel>
      </div>
      <ConfirmDialog
        open={confirmDelete}
        title={`Delete “${project.title}”?`}
        description="Scenes, jobs, render records, project files, recordings, and finished MP4s for this project will be removed from disk. This cannot be undone."
        confirmLabel="Delete project"
        loading={deleting}
        onConfirm={() => {
          setDeleting(true);
          void onDelete()
            .then((ok) => {
              if (ok) setConfirmDelete(false);
            })
            .finally(() => setDeleting(false));
        }}
        onCancel={() => setConfirmDelete(false)}
      />
    </div>
  );
}

export function WorkspacePage() {
  const { id = "" } = useParams();
  const [searchParams] = useSearchParams();
  const initialSceneRef = useRef(searchParams.get("scene"));
  const navigate = useNavigate();
  const toast = useToast();
  const playerRef = useRef<PlayerRef>(null);

  const [detail, setDetail] = useState<ProjectDetail | null>(null);
  const [scenes, setScenes] = useState<SceneRecord[]>([]);
  const [timeline, setTimeline] = useState<Timeline | null>(null);
  const [previewAspect, setPreviewAspect] = useState<Aspect | null>(null);
  const aspectRef = useRef<Aspect | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState<string | null>(null);
  const [savingScene, setSavingScene] = useState(false);
  const [savingProject, setSavingProject] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [planning, setPlanning] = useState(false);
  const [tab, setTab] = useState<Tab>("media");
  const [model, setModel] = useState("small");
  const [useLlm, setUseLlm] = useState(true);
  const [subtitles, setSubtitles] = useState(true);
  const [warnings, setWarnings] = useState<string[]>([]);

  const settings = usePolling(api.settings, 0);
  const health = usePolling(api.health, 60000);
  const jobsPoll = usePolling(() => api.jobs(80), 2500);
  const queue = usePolling(api.queue, 5000);

  useEffect(() => {
    if (settings.data) setModel(settings.data.whisperModel);
  }, [settings.data]);

  const loadAll = useCallback(
    async (options: { aspect?: Aspect; sceneId?: string | null } = {}) => {
      if (!id) return;
      const next = await api.getProject(id);
      const aspect = options.aspect ?? aspectRef.current ?? next.project.aspect;
      aspectRef.current = aspect;
      setPreviewAspect(aspect);
      setDetail(next);
      setScenes(next.scenes);
      setSubtitles(next.project.subtitles);
      setSelectedId((current) => {
        const candidate = options.sceneId ?? current;
        return candidate && next.scenes.some((scene) => scene.id === candidate)
          ? candidate
          : (next.scenes[0]?.id ?? null);
      });
      if (next.scenes.length) {
        const nextTimeline = await api.timeline(id, aspect);
        setTimeline(nextTimeline);
      } else {
        setTimeline(null);
      }
    },
    [id],
  );

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setPageError(null);
    setDetail(null);
    setScenes([]);
    setTimeline(null);
    setSelectedId(null);
    setWarnings([]);
    loadAll({ sceneId: initialSceneRef.current })
      .catch((error) => {
        if (!cancelled) setPageError(messageOf(error));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [loadAll]);

  const project = detail?.project ?? null;
  const selectedScene = scenes.find((scene) => scene.id === selectedId) ?? null;
  const projectJobs = useMemo(
    () => (jobsPoll.data ?? []).filter((job) => job.projectId === id),
    [jobsPoll.data, id],
  );
  const activeAnalyze = activeJobOf(projectJobs, "analyze");
  const activeRender = activeJobOf(projectJobs, "render");
  const llmAvailable = Boolean(
    health.data?.providers.some((provider) => provider.configured),
  );

  const knownJobs = useRef<Map<string, string> | null>(null);
  useEffect(() => {
    if (!jobsPoll.data) return;
    const next = new Map<string, string>();
    for (const job of projectJobs) {
      next.set(job.id, job.status);
      const previous = knownJobs.current?.get(job.id);
      if (
        knownJobs.current &&
        previous &&
        previous !== job.status &&
        (job.status === "done" || job.status === "error")
      ) {
        if (job.status === "error") {
          toast.push({ title: `${job.kind} job failed`, description: job.error ?? job.message, tone: "error" });
        } else {
          toast.push({ title: `${job.kind} finished`, description: job.message, tone: "success" });
          void loadAll({ aspect: aspectRef.current ?? undefined });
          if (job.kind === "render") setTab("renders");
        }
        setAnalyzing(false);
      }
    }
    knownJobs.current = next;
  }, [projectJobs, jobsPoll.data, loadAll, toast]);

  useEffect(() => {
    const sceneId = searchParams.get("scene");
    if (sceneId && scenes.some((scene) => scene.id === sceneId)) {
      setSelectedId(sceneId);
    }
    // Only react to a deliberate deep link, not to every scene refresh.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const selectScene = useCallback(
    (sceneId: string, seek = true) => {
      setSelectedId(sceneId);
      if (seek && timeline) {
        const scene = timeline.scenes.find((item) => item.id === sceneId);
        if (!scene) return;
        const frame = Math.max(0, Math.round(scene.startSec * timeline.fps));
        const apply = () => {
          try {
            playerRef.current?.seekTo(frame);
          } catch {
            window.setTimeout(() => {
              try {
                playerRef.current?.seekTo(frame);
              } catch {
                // Player not ready yet; the next manual seek will work.
              }
            }, 250);
          }
        };
        apply();
      }
    },
    [timeline],
  );

  const seekToSeconds = useCallback(
    (seconds: number) => {
      if (!timeline) return;
      try {
        playerRef.current?.seekTo(Math.max(0, Math.round(seconds * timeline.fps)));
      } catch {
        // The player is still mounting.
      }
    },
    [timeline],
  );

  const changeAspect = async (aspect: Aspect) => {
    if (!id) return;
    aspectRef.current = aspect;
    setPreviewAspect(aspect);
    if (!scenes.length) return;
    try {
      const nextTimeline = await api.timeline(id, aspect);
      setTimeline(nextTimeline);
      setSelectedId((current) => current ?? nextTimeline.scenes[0]?.id ?? null);
    } catch (error) {
      toast.push({ title: "Could not build preview", description: messageOf(error), tone: "error" });
    }
  };

  const handleUpload = async (file: File) => {
    if (!id) return;
    setUploading(true);
    try {
      const updated = await api.uploadAudio(id, file);
      setDetail(updated);
      setScenes([]);
      setTimeline(null);
      setSelectedId(null);
      setWarnings([]);
      toast.push({
        title: "Voice-over ready",
        description: `${formatDuration(updated.project.voDurationMs)} normalized to 48 kHz mono. Run Whisper next.`,
        tone: "success",
      });
      await jobsPoll.refresh();
    } catch (error) {
      toast.push({ title: "Upload failed", description: messageOf(error), tone: "error" });
    } finally {
      setUploading(false);
    }
  };

  const handleAnalyze = async () => {
    if (!id) return;
    setAnalyzing(true);
    try {
      const job = await api.analyze(id, model);
      jobsPoll.setData((current) => [job, ...(current ?? []).filter((item) => item.id !== job.id)]);
      toast.push({
        title: "Transcription queued",
        description: `Whisper ${model} is running in the background. Progress appears below.`,
        tone: "info",
      });
    } catch (error) {
      setAnalyzing(false);
      toast.push({ title: "Could not start analysis", description: messageOf(error), tone: "error" });
    }
  };

  const handleStoryboard = async () => {
    if (!id) return;
    setPlanning(true);
    setWarnings([]);
    try {
      const result = await api.storyboard(id, useLlm && llmAvailable);
      setWarnings(result.warnings ?? []);
      await loadAll({ aspect: aspectRef.current ?? undefined });
      toast.push({
        title: "Storyboard updated",
        description: `${result.scenes.length} scenes · ${result.planner}${
          result.warnings?.length ? " · check notes" : ""
        }`,
        tone: "success",
      });
    } catch (error) {
      toast.push({ title: "Storyboard failed", description: messageOf(error), tone: "error" });
    } finally {
      setPlanning(false);
    }
  };

  const handleSaveScene = async (scene: SceneRecord, patch: Record<string, unknown>) => {
    setSavingScene(true);
    try {
      const updated = await api.patchScene(scene.id, patch);
      setScenes((current) => current.map((item) => (item.id === updated.id ? updated : item)));
      if (id && aspectRef.current) {
        const nextTimeline = await api.timeline(id, aspectRef.current);
        setTimeline(nextTimeline);
      }
      toast.push({ title: "Scene saved", description: `Scene ${scene.index + 1} updated.`, tone: "success" });
    } catch (error) {
      toast.push({ title: "Could not save scene", description: messageOf(error), tone: "error" });
      throw error;
    } finally {
      setSavingScene(false);
    }
  };

  const handleLockScene = async (scene: SceneRecord, locked: boolean) => {
    try {
      const updated = await api.patchScene(scene.id, { locked });
      setScenes((current) => current.map((item) => (item.id === updated.id ? updated : item)));
      toast.push({
        title: locked ? "Scene locked" : "Scene unlocked",
        description: locked
          ? "Re-planning will preserve this scene and its timing."
          : "This scene may be replaced on the next re-plan.",
        tone: "success",
      });
    } catch (error) {
      toast.push({ title: "Could not update lock", description: messageOf(error), tone: "error" });
    }
  };

  const handleSaveProject = async (patch: Partial<ProjectRecord>) => {
    if (!id) return;
    setSavingProject(true);
    try {
      const updated = await api.patchProject(id, patch);
      setDetail(updated);
      setScenes(updated.scenes);
      setSubtitles(updated.project.subtitles);
      if (patch.aspect) {
        await changeAspect(updated.project.aspect);
      } else if (updated.scenes.length && aspectRef.current) {
        const nextTimeline = await api.timeline(id, aspectRef.current);
        setTimeline(nextTimeline);
      }
      toast.push({ title: "Project saved", tone: "success" });
    } catch (error) {
      toast.push({ title: "Could not save project", description: messageOf(error), tone: "error" });
    } finally {
      setSavingProject(false);
    }
  };

  const handleDeleteProject = async (): Promise<boolean> => {
    if (!id || !project) return false;
    try {
      await api.deleteProject(id);
      toast.push({ title: "Project deleted", description: project.title, tone: "success" });
      navigate("/projects");
      return true;
    } catch (error) {
      toast.push({ title: "Could not delete project", description: messageOf(error), tone: "error" });
      return false;
    }
  };

  const handleRender = async () => {
    if (!id || !project) return;
    const aspect = previewAspect ?? project.aspect;
    try {
      const job = await api.render(id, aspect);
      jobsPoll.setData((current) => [job, ...(current ?? []).filter((item) => item.id !== job.id)]);
      setDetail((current) =>
        current ? { ...current, project: { ...current.project, status: "rendering" } } : current,
      );
      toast.push({
        title: "Render queued",
        description: `${aspect} · 1920-class H.264. You can keep editing; the queue runs in the background.`,
        tone: "info",
      });
    } catch (error) {
      toast.push({ title: "Could not queue render", description: messageOf(error), tone: "error" });
    }
  };

  const toggleSubtitles = async () => {
    const next = !subtitles;
    setSubtitles(next);
    if (!id) return;
    try {
      const updated = await api.patchProject(id, { subtitles: next });
      setDetail(updated);
    } catch (error) {
      setSubtitles(!next);
      toast.push({ title: "Could not update subtitles", description: messageOf(error), tone: "error" });
    }
  };

  if (loading) {
    return (
      <div className="flex h-full min-h-[70vh] items-center justify-center">
        <div className="flex items-center gap-2 text-[12px] text-muted">
          <span className="h-3 w-3 animate-spin rounded-full border border-line border-t-accent" />
          Loading project…
        </div>
      </div>
    );
  }

  if (pageError || !project) {
    return (
      <div className="mx-auto max-w-2xl px-6 py-16">
        <EmptyState
          icon={<FolderOpen size={26} />}
          title="Project not available"
          description={pageError ?? "This project may have been deleted."}
          action={
            <Link to="/projects">
              <Button variant="secondary" icon={<ArrowLeft size={14} />}>
                Back to projects
              </Button>
            </Link>
          }
        />
      </div>
    );
  }

  const currentAspect = previewAspect ?? project.aspect;
  const hasScenes = scenes.length > 0 && timeline;
  const progressLabel = activeRender
    ? `${activeRender.status === "queued" ? "Queued" : "Rendering"} · ${Math.round(activeRender.progress)}%`
    : null;

  return (
    <div className="mx-auto w-full max-w-[1600px] px-5 py-5 lg:px-7">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <Link
            to="/projects"
            className="inline-flex items-center gap-1.5 text-[11px] text-muted transition hover:text-ink"
          >
            <ArrowLeft size={13} /> Projects
          </Link>
          <div className="mt-2 flex flex-wrap items-center gap-2.5">
            <h1 className="truncate text-[24px] font-semibold tracking-[-0.03em] text-ink">
              {project.title}
            </h1>
            <StatusPill status={project.status} />
            <span className="rounded border border-line bg-[#111614] px-1.5 py-0.5 font-mono text-[8px] uppercase tracking-[0.12em] text-faint">
              {project.slug}
            </span>
          </div>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted">
            <span>{aspectLabel(currentAspect)} · {currentAspect}</span>
            <span className="text-line">/</span>
            <span>{formatDuration(timeline?.durationSec ? timeline.durationSec * 1000 : project.voDurationMs, true)}</span>
            <span className="text-line">/</span>
            <span>{scenes.length} scenes</span>
            <span className="text-line">/</span>
            <span>{timeline?.cues.length ?? 0} cues</span>
            <span className="text-line">/</span>
            <span>{project.fps} fps</span>
            <span className="text-line">/</span>
            <span>updated {relativeTime(project.updatedAt)}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {progressLabel ? (
            <span className="hidden items-center gap-2 rounded-lg border border-accent/25 bg-accent/8 px-2.5 py-1.5 font-mono text-[9px] uppercase tracking-[0.1em] text-accent sm:flex">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-accent" />
              {progressLabel}
            </span>
          ) : null}
          {hasScenes ? (
            <a href={api.srtUrl(project.id)} download={`${project.slug}.srt`}>
              <Button variant="secondary" size="sm" icon={<FileText size={14} />}>
                SRT
              </Button>
            </a>
          ) : (
            <Button variant="secondary" size="sm" icon={<FileText size={14} />} disabled>
              SRT
            </Button>
          )}
          <Button
            variant="primary"
            size="sm"
            icon={<Film size={14} />}
            loading={Boolean(activeRender)}
            disabled={!hasScenes || Boolean(activeRender)}
            onClick={() => void handleRender()}
          >
            Render {currentAspect}
          </Button>
        </div>
      </div>

      {activeRender ? (
        <div className="mt-3 rounded-lg border border-accent/25 bg-accent/5 px-3 py-2">
          <div className="flex items-center justify-between gap-3">
            <span className="truncate text-[10px] text-muted">{activeRender.message}</span>
            <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-accent">
              {queue.data?.active ? "queue active" : "starting"}
              {queue.data?.queued ? ` · ${queue.data.queued} waiting` : ""}
            </span>
          </div>
          <Progress value={activeRender.progress} className="mt-1.5" />
        </div>
      ) : null}

      {hasScenes ? (
        <div className="mt-4 grid gap-4 xl:grid-cols-[minmax(0,1fr)_396px]">
          <div className="min-w-0 space-y-4">
            <Panel className="overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line/60 px-3.5 py-2.5">
                <div className="flex items-center gap-2">
                  <SectionLabel>Program monitor</SectionLabel>
                  <span className="rounded border border-line bg-[#111614] px-1.5 py-0.5 font-mono text-[8px] uppercase tracking-[0.1em] text-faint">
                    preview
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-0.5 rounded-md border border-line bg-[#111614] p-0.5">
                    {ASPECTS.map((aspect) => (
                      <button
                        key={aspect.value}
                        type="button"
                        onClick={() => void changeAspect(aspect.value)}
                        className={cx(
                          "inline-flex items-center gap-1 rounded px-1.5 py-1 font-mono text-[9px] transition",
                          currentAspect === aspect.value
                            ? "bg-surface text-ink"
                            : "text-faint hover:text-ink",
                        )}
                        title={`Preview ${aspect.label}`}
                      >
                        {aspect.icon}
                        {aspect.label}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => void toggleSubtitles()}
                    className={cx(
                      "inline-flex h-7 items-center gap-1.5 rounded-md border px-2 font-mono text-[9px] uppercase tracking-[0.1em] transition",
                      subtitles
                        ? "border-accent/35 bg-accent/8 text-accent"
                        : "border-line bg-[#111614] text-faint hover:text-muted",
                    )}
                    title="Toggle burned-in subtitles"
                  >
                    <span className={cx("h-1.5 w-1.5 rounded-full", subtitles ? "bg-accent" : "bg-faint")} />
                    subtitles
                  </button>
                </div>
              </div>
              <div className="studio-checker bg-[#0b0f0d] px-3 py-3">
                <ErrorBoundary label="Preview player failed to start">
                  <PlayerStage
                    timeline={timeline}
                    subtitles={subtitles}
                    playerRef={playerRef}
                  />
                </ErrorBoundary>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line/60 px-3.5 py-2">
                <div className="flex items-center gap-2 font-mono text-[9px] uppercase tracking-[0.1em] text-faint">
                  <span>{timeline.width}×{timeline.height}</span>
                  <span>·</span>
                  <span>{timeline.fps} fps</span>
                  <span>·</span>
                  <span>{timeline.durationInFrames} frames</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Button
                    variant="ghost"
                    size="sm"
                    icon={<Play size={12} />}
                    onClick={() => {
                      try {
                        playerRef.current?.seekTo(
                          Math.max(
                            0,
                            Math.round(
                              (timeline.scenes.find((scene) => scene.id === selectedId)?.startSec ?? 0) *
                                timeline.fps,
                            ),
                          ),
                        );
                        playerRef.current?.play();
                      } catch {
                        // Player not ready.
                      }
                    }}
                  >
                    Play from scene
                  </Button>
                  <a
                    href={`/projects/${project.id}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-[11px] text-muted transition hover:bg-surface hover:text-ink"
                  >
                    <Clapperboard size={12} /> Remotion studio
                  </a>
                </div>
              </div>
            </Panel>

            <Panel className="p-3.5">
              <WaveformStrip
                timeline={timeline}
                peaks={project.waveform}
                selectedSceneId={selectedId}
                playerRef={playerRef}
                onSelectScene={selectScene}
              />
              <div className="mt-3 flex gap-1.5 overflow-x-auto pb-1">
                {timeline.scenes.map((scene) => (
                  <button
                    key={scene.id}
                    type="button"
                    onClick={() => selectScene(scene.id, true)}
                    className={cx(
                      "group flex min-w-[104px] max-w-[140px] flex-1 flex-col items-start gap-1 rounded-md border px-2 py-1.5 text-left transition",
                      scene.id === selectedId
                        ? "border-accent/50 bg-accent/8"
                        : "border-line/70 bg-[#111614] hover:border-[#425049]",
                    )}
                  >
                    <div className="flex w-full items-center justify-between gap-1">
                      <span
                        className={cx(
                          "font-mono text-[9px]",
                          scene.id === selectedId ? "text-accent" : "text-faint",
                        )}
                      >
                        {String(scene.index + 1).padStart(2, "0")}
                      </span>
                      <span className="flex items-center gap-1">
                        {scene.locked ? <Lock size={9} className="text-accent/70" /> : null}
                        <span className="font-mono text-[8px] text-faint">
                          {scene.durationSec.toFixed(1)}s
                        </span>
                      </span>
                    </div>
                    <span className="w-full truncate text-[10px] text-muted">
                      {scene.content?.title || scene.slug}
                    </span>
                    <span className="font-mono text-[8px] uppercase tracking-[0.08em] text-faint">
                      {scene.type}
                    </span>
                  </button>
                ))}
              </div>
            </Panel>

            <Panel className="overflow-hidden">
              <div className="flex items-center gap-1 overflow-x-auto border-b border-line/60 px-2 py-1.5">
                {TABS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTab(item.id)}
                    className={cx(
                      "inline-flex shrink-0 items-center gap-1.5 rounded-md px-2.5 py-1.5 text-[11px] transition",
                      tab === item.id
                        ? "bg-surface text-ink"
                        : "text-muted hover:bg-surface/50 hover:text-ink",
                    )}
                  >
                    {item.icon}
                    {item.label}
                    {item.id === "renders" && detail?.renders.length ? (
                      <span className="rounded bg-accent/15 px-1 font-mono text-[8px] text-accent">
                        {detail.renders.length}
                      </span>
                    ) : null}
                  </button>
                ))}
              </div>
              <div className="p-3.5">
                {tab === "media" ? (
                  <MediaPanel
                    project={project}
                    settings={settings.data}
                    activeAnalyze={activeAnalyze}
                    projectJobs={projectJobs}
                    uploading={uploading}
                    analyzing={analyzing || Boolean(activeAnalyze)}
                    planning={planning}
                    model={model}
                    onModelChange={setModel}
                    useLlm={useLlm}
                    onUseLlmChange={setUseLlm}
                    llmAvailable={llmAvailable}
                    warnings={warnings}
                    onUpload={handleUpload}
                    onAnalyze={handleAnalyze}
                    onStoryboard={handleStoryboard}
                  />
                ) : null}
                {tab === "transcript" ? (
                  <TranscriptTab project={project} timeline={timeline} onSeek={seekToSeconds} />
                ) : null}
                {tab === "renders" ? (
                  <RendersTab
                    renders={detail?.renders ?? []}
                    project={project}
                    activeRender={activeRender}
                  />
                ) : null}
                {tab === "project" ? (
                  <ProjectTab
                    project={project}
                    saving={savingProject}
                    onSave={handleSaveProject}
                    onDelete={handleDeleteProject}
                  />
                ) : null}
              </div>
            </Panel>
          </div>

          <div className="min-w-0">
            {selectedScene ? (
              <div className="sticky top-4">
                <SceneInspector
                  scene={selectedScene}
                  totalScenes={scenes.length}
                  saving={savingScene}
                  onSave={(patch) => handleSaveScene(selectedScene, patch)}
                  onLock={(locked) => handleLockScene(selectedScene, locked)}
                />
              </div>
            ) : (
              <Panel className="p-4 text-[12px] text-muted">
                Select a scene to edit its copy and cues.
              </Panel>
            )}
          </div>
        </div>
      ) : (
        <div className="mt-4 grid gap-4 xl:grid-cols-[minmax(0,1fr)_396px]">
          <Panel className="p-4">
            <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-line bg-[#0d1210] px-6 py-10 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-full border border-line bg-surface text-muted">
                <Clapperboard size={20} />
              </span>
              <div className="mt-3 text-[15px] font-medium text-ink">No storyboard yet</div>
              <div className="mt-1.5 max-w-md text-[11px] leading-relaxed text-muted">
                Upload the voice-over and run Whisper, or write a script in the Project tab and
                re-plan. The player and inspector appear as soon as there are scenes.
              </div>
            </div>
            <div className="mt-4">
              <MediaPanel
                project={project}
                settings={settings.data}
                activeAnalyze={activeAnalyze}
                projectJobs={projectJobs}
                uploading={uploading}
                analyzing={analyzing || Boolean(activeAnalyze)}
                planning={planning}
                model={model}
                onModelChange={setModel}
                useLlm={useLlm}
                onUseLlmChange={setUseLlm}
                llmAvailable={llmAvailable}
                warnings={warnings}
                onUpload={handleUpload}
                onAnalyze={handleAnalyze}
                onStoryboard={handleStoryboard}
              />
            </div>
          </Panel>

          <div className="space-y-4">
            <Panel className="p-4">
              <SectionLabel>Project setup</SectionLabel>
              <div className="mt-3 space-y-3">
                {[
                  {
                    done: Boolean(project.voiceover),
                    title: "Voice-over",
                    detail: project.voiceover ? "48 kHz WAV ready" : "Upload audio or skip to script",
                  },
                  {
                    done: Boolean(project.transcriptSegments?.length),
                    title: "Transcript",
                    detail: project.transcriptSegments?.length
                      ? `${project.transcriptSegments.length} segments`
                      : "Whisper has not run",
                  },
                  {
                    done: scenes.length > 0,
                    title: "Storyboard",
                    detail: scenes.length ? `${scenes.length} scenes` : "Plan from the transcript or script",
                  },
                  {
                    done: Boolean(detail?.renders.length),
                    title: "Render",
                    detail: detail?.renders.length ? `${detail.renders.length} MP4(s)` : "No render yet",
                  },
                ].map((step) => (
                  <div key={step.title} className="flex items-start gap-2.5">
                    <span
                      className={cx(
                        "mt-0.5 flex h-4 w-4 items-center justify-center rounded-full border",
                        step.done
                          ? "border-accent/40 bg-accent/12 text-accent"
                          : "border-line bg-[#111614] text-faint",
                      )}
                    >
                      {step.done ? <CheckCircle2 size={10} /> : <ChevronRight size={10} />}
                    </span>
                    <div>
                      <div className="text-[11px] font-medium text-ink">{step.title}</div>
                      <div className="mt-0.5 text-[10px] text-faint">{step.detail}</div>
                    </div>
                  </div>
                ))}
              </div>
            </Panel>

            <Panel className="p-4">
              <SectionLabel>Source</SectionLabel>
              <div className="mt-3 space-y-2 text-[10px] text-muted">
                <div className="flex justify-between"><span>Aspect</span><span>{project.aspect}</span></div>
                <div className="flex justify-between"><span>Frame rate</span><span>{project.fps} fps</span></div>
                <div className="flex justify-between"><span>Language</span><span>{project.language}</span></div>
                <div className="flex justify-between"><span>Audio</span><span>{project.voiceover ? "present" : "none"}</span></div>
                <div className="flex justify-between"><span>Renders</span><span>{detail?.renders.length ?? 0}</span></div>
              </div>
            </Panel>

            <Panel className="border-accent/20 bg-accent/5 p-4">
              <div className="flex gap-2">
                <Sparkles size={14} className="mt-0.5 shrink-0 text-accent" />
                <div className="text-[10px] leading-relaxed text-muted">
                  Script-only projects estimate timings; the moment you add a real voice-over the
                  planner switches to absolute windows from Whisper, so the original recording is
                  never cut.
                </div>
              </div>
            </Panel>
          </div>
        </div>
      )}
    </div>
  );
}
