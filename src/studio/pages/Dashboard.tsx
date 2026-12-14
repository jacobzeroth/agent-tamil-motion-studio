import React from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  ArrowUpRight,
  AudioLines,
  Clapperboard,
  Film,
  FolderKanban,
  Gauge,
  Languages,
  PlayCircle,
  Plus,
  ShieldCheck,
  Sparkles,
  UploadCloud,
  Wand2,
} from "lucide-react";
import type { Health, ProjectSummary } from "../lib/api";
import { api } from "../lib/api";
import { usePolling } from "../lib/hooks";
import { aspectLabel, formatDuration, relativeTime } from "../lib/format";
import { Button, EmptyState, Panel, Progress, SectionLabel, StatusPill, cx } from "../components/ui";

function StatCard({
  icon,
  label,
  value,
  detail,
}: {
  icon: React.ReactNode;
  label: string;
  value: React.ReactNode;
  detail: string;
}) {
  return (
    <Panel className="relative overflow-hidden p-4">
      <div className="flex items-center justify-between">
        <SectionLabel>{label}</SectionLabel>
        <span className="text-faint">{icon}</span>
      </div>
      <div className="mt-3 text-[30px] font-semibold leading-none tracking-[-0.04em] text-ink">{value}</div>
      <div className="mt-2 text-[11px] text-muted">{detail}</div>
    </Panel>
  );
}

function ProjectTile({ project }: { project: ProjectSummary }) {
  return (
    <Link
      to={`/projects/${project.id}`}
      className="group relative flex min-w-0 flex-col overflow-hidden rounded-xl border border-line/70 bg-panel transition hover:border-accent/40 hover:bg-[#1a221e]"
    >
      <div className="relative h-[104px] overflow-hidden border-b border-line/60 bg-[#121815] p-4">
        <div
          className="absolute inset-0 opacity-[0.5]"
          style={{
            backgroundImage:
              "linear-gradient(rgba(48,58,52,0.35) 1px, transparent 1px), linear-gradient(90deg, rgba(48,58,52,0.35) 1px, transparent 1px)",
            backgroundSize: "26px 26px",
          }}
        />
        <div className="absolute -right-4 -top-6 font-mono text-[86px] font-medium leading-none tracking-[-0.08em] text-white/[0.035]">
          {String(project.sceneCount).padStart(2, "0")}
        </div>
        <div className="relative flex items-center justify-between">
          <StatusPill status={project.status} />
          <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-faint">
            {aspectLabel(project.aspect)}
          </span>
        </div>
        <div className="relative mt-3 truncate text-[15px] font-medium tracking-[-0.015em] text-ink">
          {project.title}
        </div>
        <div className="relative mt-1 truncate text-[11px] text-muted">{project.topic}</div>
      </div>
      <div className="flex items-center justify-between px-4 py-3 font-mono text-[10px] uppercase tracking-[0.1em] text-faint">
        <span>{formatDuration(project.durationMs)}</span>
        <span>{project.sceneCount} scenes</span>
        <span className="flex items-center gap-1.5 text-muted transition group-hover:text-accent-2">
          Open <ArrowUpRight size={12} />
        </span>
      </div>
    </Link>
  );
}

function PipelineStep({
  index,
  icon,
  title,
  detail,
}: {
  index: string;
  icon: React.ReactNode;
  title: string;
  detail: string;
}) {
  return (
    <div className="flex items-start gap-3">
      <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-line bg-[#121815] text-muted">
        {icon}
      </div>
      <div className="min-w-0">
        <div className="flex items-baseline gap-2">
          <span className="font-mono text-[9px] text-faint">{index}</span>
          <span className="text-[12px] font-medium text-ink">{title}</span>
        </div>
        <div className="mt-0.5 text-[11px] leading-relaxed text-muted">{detail}</div>
      </div>
    </div>
  );
}

export function DashboardPage() {
  const projects = usePolling(api.listProjects, 6000);
  const health = usePolling(api.health, 30000);
  const jobs = usePolling(() => api.jobs(8), 4000);

  const list = projects.data ?? [];
  const h: Health | null = health.data;
  const scenes = list.reduce((sum, project) => sum + project.sceneCount, 0);
  const renders = list.reduce((sum, project) => sum + project.renderCount, 0);
  const activeJobs = (jobs.data ?? []).filter(
    (job) => job.status === "queued" || job.status === "running",
  );
  const demo = list.find((project) => project.slug === "demo");
  const recent = [...list].sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
  );

  return (
    <div className="mx-auto w-full max-w-[1500px] px-6 py-7 lg:px-9">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <SectionLabel color="text-accent">Studio / Overview</SectionLabel>
          <h1 className="mt-2 text-[30px] font-semibold tracking-[-0.035em] text-ink">
            Production overview
          </h1>
          <p className="mt-1.5 max-w-xl text-[13px] leading-relaxed text-muted">
            Voice-over in, Tamil motion graphics out. Every scene here is deterministic,
            frame-accurate, and stored on this machine.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link to={demo ? `/projects/${demo.id}` : "/projects"}>
            <Button variant="secondary" icon={<PlayCircle size={15} />}>
              Open demo
            </Button>
          </Link>
          <Link to="/projects/new">
            <Button variant="primary" icon={<Plus size={15} />}>
              New project
            </Button>
          </Link>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-3 xl:grid-cols-4">
        <StatCard
          icon={<FolderKanban size={16} />}
          label="Projects"
          value={list.length}
          detail={`${list.filter((project) => project.hasAudio).length} with voice-over`}
        />
        <StatCard
          icon={<Clapperboard size={16} />}
          label="Storyboard scenes"
          value={scenes}
          detail="Across every project"
        />
        <StatCard
          icon={<Film size={16} />}
          label="Rendered MP4s"
          value={renders}
          detail={activeJobs.length ? `${activeJobs.length} job(s) in flight` : "Queue is idle"}
        />
        <StatCard
          icon={<Gauge size={16} />}
          label="Runtime"
          value={h ? (h.ffmpeg && h.ffprobe && h.whisper ? "Ready" : "Check") : "…"}
          detail={h ? `Node ${h.node.replace("v", "")} · API ok` : "Contacting studio API"}
        />
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[minmax(0,1.6fr)_minmax(320px,0.9fr)]">
        <div className="min-w-0 space-y-5">
          <section>
            <div className="mb-3 flex items-center justify-between">
              <SectionLabel>Continue working</SectionLabel>
              <Link
                to="/projects"
                className="flex items-center gap-1 text-[11px] text-muted transition hover:text-ink"
              >
                All projects <ArrowUpRight size={12} />
              </Link>
            </div>
            {projects.error ? (
              <Panel className="border-danger/30 p-4 text-[12px] text-danger">
                {projects.error.message}
              </Panel>
            ) : recent.length ? (
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {recent.slice(0, 6).map((project) => (
                  <ProjectTile key={project.id} project={project} />
                ))}
              </div>
            ) : (
              <EmptyState
                icon={<Clapperboard size={26} />}
                title="No projects yet"
                description="Start with a voice-over or a script. The planner will estimate timings when there is no recording."
                action={
                  <Link to="/projects/new">
                    <Button variant="primary" size="sm" icon={<Plus size={14} />}>
                      Create the first project
                    </Button>
                  </Link>
                }
              />
            )}
          </section>

          <Panel className="overflow-hidden">
            <div className="flex items-center justify-between border-b border-line/60 px-4 py-3">
              <SectionLabel>Recent jobs</SectionLabel>
              <Link to="/queue" className="text-[11px] text-muted transition hover:text-ink">
                Render queue
              </Link>
            </div>
            {jobs.data?.length ? (
              <div className="divide-y divide-line/50">
                {jobs.data.slice(0, 5).map((job) => (
                  <div key={job.id} className="flex items-center gap-3 px-4 py-3">
                    <span
                      className={cx(
                        "h-1.5 w-1.5 rounded-full",
                        job.status === "done"
                          ? "bg-accent"
                          : job.status === "error"
                            ? "bg-danger"
                            : job.status === "running"
                              ? "bg-warn"
                              : "bg-faint",
                      )}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-[12px] text-ink">{job.message}</span>
                        <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-faint">
                          {job.kind}
                        </span>
                      </div>
                      <div className="mt-1 flex items-center gap-2 text-[10px] text-faint">
                        <Link
                          to={`/projects/${job.projectId}`}
                          className="transition hover:text-accent-2"
                        >
                          {job.projectId}
                        </Link>
                        <span>·</span>
                        <span>{relativeTime(job.createdAt)}</span>
                      </div>
                    </div>
                    {job.status === "running" ? (
                      <div className="w-28">
                        <Progress value={job.progress} />
                      </div>
                    ) : (
                      <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-faint">
                        {job.status}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="px-4 py-8 text-center text-[12px] text-faint">
                Upload a voice-over to start the first analysis job.
              </div>
            )}
          </Panel>
        </div>

        <div className="space-y-5">
          {demo ? (
            <Panel className="relative overflow-hidden border-accent/25 bg-gradient-to-b from-[#15211b] to-panel p-5">
              <div className="absolute -right-10 -top-16 h-48 w-48 rounded-full bg-accent/10 blur-3xl" />
              <div className="relative">
                <SectionLabel color="text-accent">Ready-made explainer</SectionLabel>
                <h2 className="mt-2.5 text-[20px] font-semibold leading-tight tracking-[-0.02em] text-ink">
                  {demo.title}
                </h2>
                <p className="mt-2 text-[12px] leading-relaxed text-muted">
                  61 seconds of Tamil narration, 10 scenes, 38 subtitle cues. Use it to
                  inspect timing, copy, and every scene template.
                </p>
                <div className="mt-4 flex flex-wrap gap-2 font-mono text-[9px] uppercase tracking-[0.1em] text-faint">
                  <span className="rounded border border-line bg-black/20 px-2 py-1">16:9 · 1080p</span>
                  <span className="rounded border border-line bg-black/20 px-2 py-1">30 fps</span>
                  <span className="rounded border border-line bg-black/20 px-2 py-1">Tamil</span>
                </div>
                <Link to={`/projects/${demo.id}`} className="mt-4 inline-flex">
                  <Button variant="primary" size="sm" icon={<PlayCircle size={14} />}>
                    Open demo project
                  </Button>
                </Link>
              </div>
            </Panel>
          ) : null}

          <Panel className="p-4">
            <div className="flex items-center justify-between">
              <SectionLabel>Pipeline</SectionLabel>
              <Sparkles size={14} className="text-faint" />
            </div>
            <div className="mt-4 space-y-4">
              <PipelineStep
                index="01"
                icon={<UploadCloud size={14} />}
                title="Voice-over or script"
                detail="Upload WAV, MP3, M4A — or write the narration and let the planner estimate timing."
              />
              <PipelineStep
                index="02"
                icon={<AudioLines size={14} />}
                title="Normalize + waveform"
                detail="FFmpeg converts to 48 kHz mono WAV. Original recording stays untouched."
              />
              <PipelineStep
                index="03"
                icon={<Languages size={14} />}
                title="Whisper transcript"
                detail="Tamil word timestamps become subtitle cues. You can edit every cue."
              />
              <PipelineStep
                index="04"
                icon={<Wand2 size={14} />}
                title="Semantic storyboard"
                detail="The deterministic planner segments the narration; optional LLM copy is validated."
              />
              <PipelineStep
                index="05"
                icon={<Film size={14} />}
                title="Remotion render"
                detail="Frames, audio, and H.264 muxing run in a background queue with live progress."
              />
            </div>
          </Panel>

          <Panel className="p-4">
            <div className="flex items-center justify-between">
              <SectionLabel>Environment</SectionLabel>
              <Link to="/settings" className="text-[11px] text-muted transition hover:text-ink">
                Settings
              </Link>
            </div>
            <div className="mt-3 space-y-2.5">
              {[
                { label: "FFmpeg", ok: h?.ffmpeg, detail: "audio + MP4 muxing" },
                { label: "FFprobe", ok: h?.ffprobe, detail: "duration + stream checks" },
                { label: "Whisper", ok: h?.whisper, detail: "Tamil transcription" },
                { label: "SQLite", ok: h?.database, detail: "projects + scene state" },
              ].map((item) => (
                <div key={item.label} className="flex items-center gap-2.5">
                  <span
                    className={cx(
                      "h-1.5 w-1.5 rounded-full",
                      item.ok === undefined ? "bg-faint" : item.ok ? "bg-accent" : "bg-danger",
                    )}
                  />
                  <span className="w-16 text-[11px] text-ink">{item.label}</span>
                  <span className="flex-1 text-[10px] text-faint">{item.detail}</span>
                  <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-faint">
                    {item.ok === undefined ? "…" : item.ok ? "ready" : "missing"}
                  </span>
                </div>
              ))}
              <div className="flex items-center gap-2.5 border-t border-line/60 pt-2.5">
                <ShieldCheck size={13} className="text-muted" />
                <span className="text-[11px] text-muted">Copy provider</span>
                <span className="ml-auto font-mono text-[9px] uppercase tracking-[0.1em] text-accent">
                  {h?.activeProvider === "auto" || !h?.activeProvider
                    ? "local heuristic"
                    : h.activeProvider}
                </span>
              </div>
            </div>
          </Panel>
        </div>
      </div>
    </div>
  );
}
