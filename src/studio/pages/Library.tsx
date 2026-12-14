import React, { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowUpRight,
  Check,
  Copy,
  Download,
  Film,
  FolderOpen,
  HardDrive,
  Search,
  Video,
} from "lucide-react";
import type { LibraryRender } from "../lib/api";
import { api } from "../lib/api";
import { usePolling } from "../lib/hooks";
import { aspectLabel, formatBytes, formatDuration, relativeTime } from "../lib/format";
import {
  Button,
  EmptyState,
  IconButton,
  Input,
  Panel,
  SectionLabel,
  cx,
} from "../components/ui";

const FILTERS = [
  { value: "all", label: "All outputs" },
  { value: "16:9", label: "Landscape" },
  { value: "9:16", label: "Portrait" },
  { value: "1:1", label: "Square" },
] as const;

function CopyPathButton({ path }: { path: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <IconButton
      label={copied ? "Path copied" : "Copy file path"}
      onClick={() => {
        void navigator.clipboard
          .writeText(path)
          .then(() => {
            setCopied(true);
            window.setTimeout(() => setCopied(false), 1400);
          })
          .catch(() => {
            setCopied(false);
          });
      }}
    >
      {copied ? <Check size={13} className="text-accent" /> : <Copy size={13} />}
    </IconButton>
  );
}

function RenderCard({ render }: { render: LibraryRender }) {
  return (
    <div className="overflow-hidden rounded-xl border border-line/70 bg-panel">
      <div className="relative bg-black">
        <video
          src={api.renderUrl(render)}
          controls
          preload="metadata"
          playsInline
          className={cx(
            "w-full bg-black object-contain",
            render.aspect === "9:16" ? "aspect-[9/16] max-h-[420px]" : "aspect-video",
          )}
        />
        <span className="pointer-events-none absolute left-2 top-2 rounded border border-white/10 bg-black/55 px-1.5 py-0.5 font-mono text-[8px] uppercase tracking-[0.12em] text-white/75 backdrop-blur">
          {render.aspect}
        </span>
      </div>
      <div className="p-3.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <Link
              to={`/projects/${render.projectId}`}
              className="block truncate text-[12px] font-medium text-ink transition hover:text-accent-2"
            >
              {render.projectTitle}
            </Link>
            <div className="mt-0.5 truncate font-mono text-[9px] text-faint">
              {render.path.replace(/^out\//, "")}
            </div>
          </div>
          <span className="shrink-0 rounded border border-line bg-[#111614] px-1.5 py-0.5 font-mono text-[8px] uppercase tracking-[0.1em] text-faint">
            {aspectLabel(render.aspect)}
          </span>
        </div>
        <div className="mt-2.5 flex flex-wrap gap-x-3 gap-y-1 font-mono text-[9px] uppercase tracking-[0.08em] text-faint">
          <span>
            {render.width}×{render.height}
          </span>
          <span>{render.fps} fps</span>
          <span>{formatDuration(render.durationMs, true)}</span>
          <span>{formatBytes(render.sizeBytes)}</span>
        </div>
        <div className="mt-3 flex items-center justify-between gap-2 border-t border-line/60 pt-2.5">
          <span className="text-[10px] text-faint">{relativeTime(render.createdAt)}</span>
          <div className="flex items-center gap-1">
            <CopyPathButton path={render.path} />
            <Link
              to={`/projects/${render.projectId}`}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-transparent px-2 text-[10px] text-muted transition hover:border-line hover:bg-surface hover:text-ink"
            >
              Project <ArrowUpRight size={11} />
            </Link>
            <a
              href={api.renderUrl(render)}
              download
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-accent/30 bg-accent/8 px-2.5 text-[10px] text-accent transition hover:border-accent/50 hover:bg-accent/12"
            >
              <Download size={12} /> MP4
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}

export function LibraryPage() {
  const renders = usePolling(api.allRenders, 8000);
  const [filter, setFilter] = useState<string>("all");
  const [query, setQuery] = useState("");

  const list = renders.data ?? [];
  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return list
      .filter((render) => (filter === "all" ? true : render.aspect === filter))
      .filter((render) =>
        needle
          ? `${render.projectTitle} ${render.path} ${render.projectSlug}`
              .toLowerCase()
              .includes(needle)
          : true,
      );
  }, [list, filter, query]);

  const totalBytes = list.reduce((sum, render) => sum + render.sizeBytes, 0);
  const totalMs = list.reduce((sum, render) => sum + render.durationMs, 0);

  return (
    <div className="mx-auto w-full max-w-[1500px] px-6 py-7 lg:px-9">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <SectionLabel color="text-accent">Studio / Library</SectionLabel>
          <h1 className="mt-2 text-[30px] font-semibold tracking-[-0.035em] text-ink">
            Finished outputs
          </h1>
          <p className="mt-1.5 max-w-xl text-[13px] leading-relaxed text-muted">
            Every MP4 rendered on this machine, across all projects. Files stay in{" "}
            <span className="font-mono text-[11px] text-muted">out/</span> until you remove the
            project.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="rounded-lg border border-line/70 bg-panel px-3 py-2">
            <div className="font-mono text-[8px] uppercase tracking-[0.12em] text-faint">MP4s</div>
            <div className="mt-0.5 text-[14px] font-medium text-ink">{list.length}</div>
          </div>
          <div className="rounded-lg border border-line/70 bg-panel px-3 py-2">
            <div className="font-mono text-[8px] uppercase tracking-[0.12em] text-faint">Storage</div>
            <div className="mt-0.5 text-[14px] font-medium text-ink">{formatBytes(totalBytes)}</div>
          </div>
          <div className="rounded-lg border border-line/70 bg-panel px-3 py-2">
            <div className="font-mono text-[8px] uppercase tracking-[0.12em] text-faint">Runtime</div>
            <div className="mt-0.5 text-[14px] font-medium text-ink">
              {totalMs ? formatDuration(totalMs, true) : "—"}
            </div>
          </div>
        </div>
      </div>

      <Panel className="mt-6 overflow-hidden">
        <div className="flex flex-wrap items-center gap-3 border-b border-line/60 px-4 py-3">
          <div className="relative min-w-[220px] flex-1">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-faint" />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search project or filename…"
              className="h-9 pl-9"
              aria-label="Search outputs"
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
        </div>

        <div className="p-4">
          {renders.error ? (
            <div className="rounded-lg border border-danger/30 bg-danger/5 px-4 py-8 text-center text-[12px] text-danger">
              {renders.error.message}
            </div>
          ) : filtered.length ? (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {filtered.map((render) => (
                <RenderCard key={render.id} render={render} />
              ))}
            </div>
          ) : list.length ? (
            <EmptyState
              className="border-0"
              icon={<Search size={24} />}
              title="No outputs match"
              description="Try a different aspect filter or search term."
              action={
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setFilter("all");
                    setQuery("");
                  }}
                >
                  Clear filters
                </Button>
              }
            />
          ) : (
            <EmptyState
              icon={<Film size={26} />}
              title="No renders yet"
              description="Open a project with a storyboard and queue a render. Finished MP4s appear here automatically."
              action={
                <Link to="/projects">
                  <Button variant="primary" size="sm" icon={<FolderOpen size={14} />}>
                    Open projects
                  </Button>
                </Link>
              }
            />
          )}
        </div>
      </Panel>

      <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px] text-faint">
        <HardDrive size={12} />
        <span>
          Renders are written by the background queue, then recorded in SQLite with their exact
          dimensions, duration, and size.
        </span>
        <span className="ml-auto flex items-center gap-1 font-mono text-[9px] uppercase tracking-[0.1em]">
          <Video size={11} /> H.264 + AAC
        </span>
      </div>
    </div>
  );
}
