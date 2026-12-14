import React, { useMemo } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  Download,
  Film,
  ListChecks,
  Loader2,
  RefreshCw,
  ScanText,
  Timer,
} from "lucide-react";
import type { JobWithProject } from "../lib/api";
import { api } from "../lib/api";
import { usePolling } from "../lib/hooks";
import { formatDuration, relativeTime } from "../lib/format";
import { useToast } from "../components/Toast";
import {
  Button,
  EmptyState,
  IconButton,
  Panel,
  Progress,
  SectionLabel,
  cx,
} from "../components/ui";

const FILTERS = [
  { value: "all", label: "All" },
  { value: "running", label: "Running" },
  { value: "queued", label: "Queued" },
  { value: "done", label: "Done" },
  { value: "error", label: "Failed" },
] as const;

const KIND_META: Record<string, { label: string; icon: React.ReactNode }> = {
  render: { label: "Render", icon: <Film size={13} /> },
  analyze: { label: "Transcribe", icon: <ScanText size={13} /> },
  transcribe: { label: "Transcribe", icon: <ScanText size={13} /> },
};

function StatusMark({ status }: { status: JobWithProject["status"] }) {
  if (status === "running") {
    return (
      <span className="flex h-7 w-7 items-center justify-center rounded-full border border-warn/35 bg-warn/10 text-warn">
        <Loader2 size={13} className="animate-spin" />
      </span>
    );
  }
  if (status === "done") {
    return (
      <span className="flex h-7 w-7 items-center justify-center rounded-full border border-accent/35 bg-accent/10 text-accent">
        <CheckCircle2 size={13} />
      </span>
    );
  }
  if (status === "error") {
    return (
      <span className="flex h-7 w-7 items-center justify-center rounded-full border border-danger/35 bg-danger/10 text-danger">
        <AlertTriangle size={13} />
      </span>
    );
  }
  return (
    <span className="flex h-7 w-7 items-center justify-center rounded-full border border-line bg-surface text-faint">
      <Clock size={13} />
    </span>
  );
}

function jobDuration(job: JobWithProject): number {
  const start = new Date(job.createdAt).getTime();
  const end =
    job.status === "running" || job.status === "queued"
      ? Date.now()
      : new Date(job.updatedAt).getTime();
  return Math.max(0, end - start);
}

function JobCard({ job }: { job: JobWithProject }) {
  const meta = KIND_META[job.kind] ?? { label: job.kind, icon: <ListChecks size={13} /> };
  const renderOutput =
    job.kind === "render" && job.status === "done" && job.output
      ? `/files/${job.output.replace(/^out\//, "")}`
      : null;

  return (
    <div className="px-4 py-3.5">
      <div className="flex items-start gap-3">
        <StatusMark status={job.status} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="inline-flex items-center gap-1.5 rounded border border-line bg-[#111614] px-1.5 py-0.5 font-mono text-[8px] uppercase tracking-[0.12em] text-muted">
              {meta.icon}
              {meta.label}
            </span>
            <Link
              to={`/projects/${job.projectId}`}
              className="truncate text-[12px] font-medium text-ink transition hover:text-accent-2"
            >
              {job.projectTitle ?? job.projectId}
            </Link>
            <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-faint">
              {job.status}
            </span>
            <span className="ml-auto shrink-0 font-mono text-[9px] tabular-nums text-faint">
              {formatDuration(jobDuration(job))}
            </span>
          </div>

          <div className="mt-1 truncate text-[11px] text-muted">{job.message}</div>

          {job.status === "running" || job.status === "queued" ? (
            <div className="mt-2 flex items-center gap-2.5">
              <Progress
                value={job.progress}
                tone={job.status === "queued" ? "warn" : "accent"}
                className="flex-1"
              />
              <span className="w-9 text-right font-mono text-[9px] tabular-nums text-muted">
                {Math.round(job.progress)}%
              </span>
            </div>
          ) : null}

          {job.error ? (
            <div className="mt-2 whitespace-pre-wrap rounded-md border border-danger/25 bg-danger/8 px-2.5 py-1.5 text-[10px] leading-relaxed text-danger">
              {job.error}
            </div>
          ) : null}

          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[9px] uppercase tracking-[0.08em] text-faint">
            <span>{relativeTime(job.createdAt)}</span>
            <span className="text-line">/</span>
            <span className="truncate">{job.id}</span>
            {renderOutput ? (
              <a
                href={renderOutput}
                download
                className="ml-auto inline-flex items-center gap-1 text-[10px] normal-case tracking-normal text-accent transition hover:text-accent-2"
              >
                <Download size={11} /> Download MP4
              </a>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}

export function QueuePage() {
  const jobs = usePolling(() => api.jobs(150), 2500);
  const queue = usePolling(api.queue, 3000);
  const toast = useToast();
  const [filter, setFilter] = React.useState<string>("all");

  const list = jobs.data ?? [];
  const counts = useMemo(
    () => ({
      running: list.filter((job) => job.status === "running").length,
      queued: list.filter((job) => job.status === "queued").length,
      done: list.filter((job) => job.status === "done").length,
      error: list.filter((job) => job.status === "error").length,
    }),
    [list],
  );
  const visible = useMemo(
    () => (filter === "all" ? list : list.filter((job) => job.status === filter)),
    [list, filter],
  );

  const refreshAll = async () => {
    await Promise.allSettled([jobs.refresh(), queue.refresh()]);
    if (jobs.error) {
      toast.push({ title: "Could not refresh jobs", description: jobs.error.message, tone: "error" });
    }
  };

  return (
    <div className="mx-auto w-full max-w-[1300px] px-6 py-7 lg:px-9">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <SectionLabel color="text-accent">Studio / Queue</SectionLabel>
          <h1 className="mt-2 text-[30px] font-semibold tracking-[-0.035em] text-ink">
            Background jobs
          </h1>
          <p className="mt-1.5 max-w-xl text-[13px] leading-relaxed text-muted">
            Renders run one at a time through Remotion; Whisper analysis runs as soon as it is
            queued. Progress is written to SQLite, so restarting the app does not lose job history.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span
            className={cx(
              "flex h-8 items-center gap-2 rounded-lg border px-2.5 font-mono text-[9px] uppercase tracking-[0.1em]",
              queue.data?.active
                ? "border-accent/30 bg-accent/8 text-accent"
                : "border-line bg-panel text-muted",
            )}
          >
            <span
              className={cx(
                "h-1.5 w-1.5 rounded-full",
                queue.data?.active ? "animate-pulse bg-accent" : "bg-faint",
              )}
            />
            {queue.data?.active ? "queue running" : "queue idle"}
            {queue.data?.queued ? ` · ${queue.data.queued} waiting` : ""}
          </span>
          <Button
            variant="secondary"
            size="sm"
            icon={<RefreshCw size={13} className={jobs.loading ? "animate-spin" : ""} />}
            onClick={() => void refreshAll()}
          >
            Refresh
          </Button>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: "Running", value: counts.running, tone: "text-warn" },
          { label: "Queued in renderer", value: queue.data?.queued ?? 0, tone: "text-muted" },
          { label: "Completed", value: counts.done, tone: "text-accent-2" },
          { label: "Failed", value: counts.error, tone: counts.error ? "text-danger" : "text-muted" },
        ].map((stat) => (
          <Panel key={stat.label} className="px-4 py-3">
            <div className="font-mono text-[8px] uppercase tracking-[0.14em] text-faint">
              {stat.label}
            </div>
            <div className={cx("mt-1.5 text-[24px] font-semibold leading-none tracking-[-0.03em]", stat.tone)}>
              {stat.value}
            </div>
          </Panel>
        ))}
      </div>

      <Panel className="mt-5 overflow-hidden">
        <div className="flex flex-wrap items-center gap-2 border-b border-line/60 px-4 py-2.5">
          <div className="flex items-center gap-1 rounded-lg border border-line bg-[#111614] p-1">
            {FILTERS.map((item) => {
              const count =
                item.value === "all"
                  ? list.length
                  : counts[item.value as keyof typeof counts] ?? 0;
              return (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => setFilter(item.value)}
                  className={cx(
                    "rounded-md px-2.5 py-1 text-[11px] transition",
                    filter === item.value
                      ? "bg-surface text-ink shadow-sm"
                      : "text-muted hover:text-ink",
                  )}
                >
                  {item.label}
                  <span className="ml-1.5 font-mono text-[9px] text-faint">{count}</span>
                </button>
              );
            })}
          </div>
          <span className="ml-auto flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.1em] text-faint">
            <Timer size={11} />
            live · 2.5s
          </span>
        </div>

        {jobs.error ? (
          <div className="px-4 py-10 text-center text-[12px] text-danger">{jobs.error.message}</div>
        ) : visible.length ? (
          <div className="divide-y divide-line/50">
            {visible.map((job) => (
              <JobCard key={job.id} job={job} />
            ))}
          </div>
        ) : (
          <EmptyState
            className="m-4 border-0"
            icon={<ListChecks size={26} />}
            title={list.length ? "No jobs in this state" : "No jobs yet"}
            description={
              list.length
                ? "Switch filters to see the rest of the history."
                : "Queue a render from a project workspace, or upload a voice-over and run Whisper."
            }
            action={
              <Link to="/projects">
                <Button variant="secondary" size="sm" icon={<ArrowUpRight size={13} />}>
                  Open projects
                </Button>
              </Link>
            }
          />
        )}
      </Panel>

      <div className="mt-3 flex items-center gap-2 text-[11px] text-faint">
        <AlertTriangle size={12} />
        <span>
          A failed render keeps its error text and leaves the project storyboard intact. Re-queue it
          from the workspace after fixing the cause.
        </span>
      </div>
    </div>
  );
}
