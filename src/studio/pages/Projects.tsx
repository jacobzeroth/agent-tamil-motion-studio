import React, { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowUpRight,
  AudioLines,
  Clapperboard,
  Film,
  FolderKanban,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { api } from "../lib/api";
import type { ProjectSummary } from "../lib/api";
import { usePolling } from "../lib/hooks";
import { aspectLabel, formatDuration, relativeTime } from "../lib/format";
import { useToast } from "../components/Toast";
import {
  Button,
  ConfirmDialog,
  EmptyState,
  Input,
  Panel,
  SectionLabel,
  Select,
  StatusPill,
  cx,
} from "../components/ui";

const FILTERS = [
  { value: "all", label: "All" },
  { value: "draft", label: "Draft" },
  { value: "analyzed", label: "Analyzed" },
  { value: "storyboard", label: "Storyboard" },
  { value: "rendered", label: "Rendered" },
  { value: "error", label: "Error" },
] as const;

export function ProjectsPage() {
  const projects = usePolling(api.listProjects, 6000);
  const toast = useToast();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<string>("all");
  const [pendingDelete, setPendingDelete] = useState<ProjectSummary | null>(null);
  const [deleting, setDeleting] = useState(false);

  const list = projects.data ?? [];
  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return list
      .filter((project) => (filter === "all" ? true : project.status === filter))
      .filter((project) =>
        needle
          ? `${project.title} ${project.topic}`.toLowerCase().includes(needle)
          : true,
      )
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  }, [list, query, filter]);

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      await api.deleteProject(pendingDelete.id);
      toast.push({ title: "Project deleted", description: pendingDelete.title, tone: "success" });
      setPendingDelete(null);
      await projects.refresh();
    } catch (error) {
      toast.push({
        title: "Could not delete project",
        description: error instanceof Error ? error.message : String(error),
        tone: "error",
      });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-[1500px] px-6 py-7 lg:px-9">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <SectionLabel color="text-accent">Studio / Projects</SectionLabel>
          <h1 className="mt-2 text-[30px] font-semibold tracking-[-0.035em] text-ink">Projects</h1>
          <p className="mt-1.5 text-[13px] text-muted">
            {list.length} project{list.length === 1 ? "" : "s"} on this machine. Demo projects are
            read-only protected.
          </p>
        </div>
        <Link to="/projects/new">
          <Button variant="primary" icon={<Plus size={15} />}>
            New project
          </Button>
        </Link>
      </div>

      <Panel className="mt-6 overflow-hidden">
        <div className="flex flex-wrap items-center gap-3 border-b border-line/60 px-4 py-3">
          <div className="relative min-w-[220px] flex-1">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-faint" />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search title or topic…"
              className="h-9 pl-9"
              aria-label="Search projects"
            />
          </div>
          <div className="flex items-center gap-1 rounded-lg border border-line bg-[#111614] p-1">
            {FILTERS.map((item) => (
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
              </button>
            ))}
          </div>
          <Select
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
            className="h-9 w-[150px] sm:hidden"
            aria-label="Filter by status"
          >
            {FILTERS.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </Select>
        </div>

        {projects.error ? (
          <div className="px-4 py-10 text-center text-[12px] text-danger">{projects.error.message}</div>
        ) : filtered.length ? (
          <div className="divide-y divide-line/50">
            {filtered.map((project) => (
              <div
                key={project.id}
                className="group flex flex-wrap items-center gap-4 px-4 py-3.5 transition hover:bg-surface/35"
              >
                <div
                  className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-line bg-[#121815] font-mono text-[11px] text-muted"
                  title={project.colorScheme ? `Accent ${project.colorScheme.accent}` : undefined}
                >
                  {String(project.sceneCount).padStart(2, "0")}
                  <span
                    className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full border border-[#0c1110]"
                    style={{ background: project.colorScheme?.accent ?? "#10B981" }}
                  />
                </div>
                <div className="min-w-[220px] flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      to={`/projects/${project.id}`}
                      className="text-[13px] font-medium text-ink transition hover:text-accent-2"
                    >
                      {project.title}
                    </Link>
                    <StatusPill status={project.status} />
                    {project.slug === "demo" ? (
                      <span className="rounded border border-accent/25 bg-accent/8 px-1.5 py-0.5 font-mono text-[8px] uppercase tracking-[0.14em] text-accent">
                        Demo
                      </span>
                    ) : null}
                  </div>
                  <div className="mt-0.5 truncate text-[11px] text-muted">{project.topic}</div>
                </div>
                <div className="hidden w-[94px] shrink-0 sm:block">
                  <div className="font-mono text-[9px] uppercase tracking-[0.12em] text-faint">Aspect</div>
                  <div className="mt-0.5 text-[11px] text-muted">{aspectLabel(project.aspect)}</div>
                </div>
                <div className="hidden w-[74px] shrink-0 md:block">
                  <div className="font-mono text-[9px] uppercase tracking-[0.12em] text-faint">Length</div>
                  <div className="mt-0.5 text-[11px] text-muted">{formatDuration(project.durationMs)}</div>
                </div>
                <div className="hidden w-[76px] shrink-0 lg:block">
                  <div className="font-mono text-[9px] uppercase tracking-[0.12em] text-faint">Audio</div>
                  <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-muted">
                    <AudioLines size={11} className={project.hasAudio ? "text-accent" : "text-faint"} />
                    {project.hasAudio ? "yes" : "none"}
                  </div>
                </div>
                <div className="hidden w-[70px] shrink-0 xl:block">
                  <div className="font-mono text-[9px] uppercase tracking-[0.12em] text-faint">Renders</div>
                  <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-muted">
                    <Film size={11} className={project.renderCount ? "text-accent" : "text-faint"} />
                    {project.renderCount}
                  </div>
                </div>
                <div className="hidden w-[82px] shrink-0 text-right lg:block">
                  <div className="font-mono text-[9px] uppercase tracking-[0.12em] text-faint">Updated</div>
                  <div className="mt-0.5 text-[11px] text-muted">{relativeTime(project.updatedAt)}</div>
                </div>
                <div className="flex items-center gap-1">
                  <Link
                    to={`/projects/${project.id}`}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 text-[11px] text-ink transition hover:border-accent/40 hover:text-accent-2"
                  >
                    Open <ArrowUpRight size={12} />
                  </Link>
                  <Button
                    variant="ghost"
                    size="sm"
                    icon={<Trash2 size={13} />}
                    disabled={project.slug === "demo"}
                    title={project.slug === "demo" ? "The demo project cannot be deleted" : "Delete project"}
                    onClick={() => setPendingDelete(project)}
                    className="hover:bg-danger/10 hover:text-danger"
                  >
                    Delete
                  </Button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <EmptyState
            className="m-4 border-0"
            icon={filter === "all" && !query ? <FolderKanban size={26} /> : <Clapperboard size={26} />}
            title={list.length ? "No projects match" : "No projects yet"}
            description={
              list.length
                ? "Try a different search or status filter."
                : "Create a project from a voice-over or a script to get started."
            }
            action={
              <Link to="/projects/new">
                <Button variant="primary" size="sm" icon={<Plus size={14} />}>
                  New project
                </Button>
              </Link>
            }
          />
        )}
      </Panel>

      <div className="mt-3 flex items-center gap-2 text-[11px] text-faint">
        <span className="h-1 w-1 rounded-full bg-faint" />
        Projects are stored under <span className="font-mono text-muted">projects/</span> and indexed
        in <span className="font-mono text-muted">data/studio.db</span>.
      </div>

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title={`Delete “${pendingDelete?.title ?? ""}”?`}
        description="Scenes, jobs, render records, project files, and finished MP4s for this project will be removed. This cannot be undone."
        confirmLabel="Delete project"
        loading={deleting}
        onConfirm={() => void confirmDelete()}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
}
