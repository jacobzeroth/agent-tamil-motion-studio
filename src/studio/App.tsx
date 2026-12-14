import React, { useEffect } from "react";
import { NavLink, Route, Routes, useLocation } from "react-router-dom";
import {
  Activity,
  Clapperboard,
  FolderKanban,
  LayoutDashboard,
  ListChecks,
  Plus,
  Settings,
  Video,
} from "lucide-react";
import { api } from "./lib/api";
import { usePolling } from "./lib/hooks";
import { ToastProvider } from "./components/Toast";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { SectionLabel, cx } from "./components/ui";
import { DashboardPage } from "./pages/Dashboard";
import { ProjectsPage } from "./pages/Projects";
import { NewProjectPage } from "./pages/NewProject";
import { WorkspacePage } from "./pages/Workspace";
import { LibraryPage } from "./pages/Library";
import { QueuePage } from "./pages/Queue";
import { SettingsPage } from "./pages/Settings";

const NAV = [
  { to: "/", label: "Overview", icon: LayoutDashboard, end: true },
  { to: "/projects", label: "Projects", icon: FolderKanban, end: false },
  { to: "/library", label: "Library", icon: Video, end: false },
  { to: "/queue", label: "Render queue", icon: ListChecks, end: false },
  { to: "/settings", label: "Settings", icon: Settings, end: false },
];

function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <div className={cx("flex items-center gap-2.5", compact && "gap-2")}>
      <span className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-accent/30 bg-accent/10 text-accent">
        <Clapperboard size={17} strokeWidth={1.8} />
        <span className="absolute -right-0.5 -top-0.5 h-1.5 w-1.5 rounded-full bg-accent-2" />
      </span>
      <span className="min-w-0">
        <span className="block text-[13px] font-semibold uppercase leading-tight tracking-[0.14em] text-ink">
          Agent Tamil
        </span>
        <span className="block font-tamil text-[10px] leading-tight text-faint">மோஷன் ஸ்டுடியோ</span>
      </span>
    </div>
  );
}

function QueueBadge() {
  const queue = usePolling(api.queue, 6000);
  const count = (queue.data?.queued ?? 0) + (queue.data?.active ? 1 : 0);
  if (!count) return null;
  return (
    <span
      className={cx(
        "ml-auto rounded-full border px-1.5 py-0.5 font-mono text-[8px] tabular-nums",
        queue.data?.active
          ? "border-accent/35 bg-accent/10 text-accent"
          : "border-line bg-surface text-muted",
      )}
    >
      {count}
    </span>
  );
}

function Sidebar() {
  return (
    <aside className="sticky top-0 hidden h-screen w-[236px] shrink-0 flex-col border-r border-line/70 bg-[#0c1110] lg:flex">
      <div className="px-4 py-5">
        <Brand />
      </div>
      <div className="px-3">
        <NavLink
          to="/projects/new"
          className={({ isActive }) =>
            cx(
              "studio-focus flex h-9 items-center justify-center gap-2 rounded-lg border text-[12px] font-medium transition",
              isActive
                ? "border-accent/70 bg-accent text-[#052e23]"
                : "border-accent/60 bg-accent text-[#052e23] hover:border-accent-2 hover:bg-accent-2",
            )
          }
        >
          <Plus size={14} />
          New project
        </NavLink>
      </div>
      <nav className="mt-5 flex-1 space-y-0.5 overflow-y-auto px-3">
        <div className="px-2 pb-2">
          <SectionLabel>Studio</SectionLabel>
        </div>
        {NAV.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cx(
                  "studio-focus group flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-[12px] transition",
                  isActive
                    ? "bg-surface text-ink shadow-[inset_2px_0_0_0_#10B981]"
                    : "text-muted hover:bg-surface/55 hover:text-ink",
                )
              }
            >
              {({ isActive }) => (
                <>
                  <Icon
                    size={15}
                    strokeWidth={1.8}
                    className={isActive ? "text-accent" : "text-faint group-hover:text-muted"}
                  />
                  <span className="truncate">{item.label}</span>
                  {item.to === "/queue" ? <QueueBadge /> : null}
                </>
              )}
            </NavLink>
          );
        })}
      </nav>
      <HealthFooter />
    </aside>
  );
}

function HealthFooter() {
  const health = usePolling(api.health, 30000);
  const h = health.data;
  const offline = Boolean(health.error) || (!h && !health.loading);

  return (
    <div className="border-t border-line/70 px-4 py-3.5">
      <div className="flex items-center justify-between">
        <SectionLabel>Runtime</SectionLabel>
        <span
          className={cx(
            "flex items-center gap-1.5 font-mono text-[8px] uppercase tracking-[0.14em]",
            offline ? "text-danger" : h ? "text-accent" : "text-faint",
          )}
        >
          <span
            className={cx(
              "h-1.5 w-1.5 rounded-full",
              offline ? "bg-danger" : h ? "bg-accent animate-pulse" : "bg-faint",
            )}
          />
          {offline ? "API offline" : h ? "API online" : "connecting"}
        </span>
      </div>
      <div className="mt-2.5 space-y-1.5">
        {[
          { label: "FFmpeg", ok: h?.ffmpeg },
          { label: "Whisper", ok: h?.whisper },
          { label: "SQLite", ok: h?.database },
        ].map((item) => (
          <div key={item.label} className="flex items-center gap-2 text-[10px]">
            <span
              className={cx(
                "h-1 w-1 rounded-full",
                item.ok === undefined ? "bg-faint" : item.ok ? "bg-accent" : "bg-danger",
              )}
            />
            <span className="text-muted">{item.label}</span>
            <span className="ml-auto font-mono text-[8px] uppercase tracking-[0.12em] text-faint">
              {item.ok === undefined ? "…" : item.ok ? "ok" : "missing"}
            </span>
          </div>
        ))}
      </div>
      <div className="mt-3 flex items-center gap-1.5 border-t border-line/60 pt-2.5 text-[9px] text-faint">
        <Activity size={10} />
        <span className="truncate">
          {h ? `Node ${h.node.replace("v", "")} · v${h.version}` : "Local-first workspace"}
        </span>
      </div>
    </div>
  );
}

function MobileHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-line/70 bg-[#0c1110]/95 backdrop-blur lg:hidden">
      <div className="flex items-center justify-between px-4 py-3">
        <Brand compact />
        <NavLink
          to="/projects/new"
          className="studio-focus inline-flex h-8 items-center gap-1.5 rounded-lg border border-accent/60 bg-accent px-2.5 text-[11px] font-medium text-[#052e23]"
        >
          <Plus size={13} />
          New
        </NavLink>
      </div>
      <nav className="flex gap-1 overflow-x-auto px-3 pb-2">
        {NAV.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cx(
                  "inline-flex shrink-0 items-center gap-1.5 rounded-md px-2.5 py-1.5 text-[11px] transition",
                  isActive ? "bg-surface text-ink" : "text-muted hover:text-ink",
                )
              }
            >
              {({ isActive }) => (
                <>
                  <Icon size={13} className={isActive ? "text-accent" : "text-faint"} />
                  {item.label}
                </>
              )}
            </NavLink>
          );
        })}
      </nav>
    </header>
  );
}

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
  }, [pathname]);
  return null;
}

function NotFoundPage() {
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-lg flex-col items-center justify-center px-6 text-center">
      <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-faint">404</span>
      <h1 className="mt-2 text-[24px] font-semibold tracking-[-0.03em] text-ink">Page not found</h1>
      <p className="mt-2 text-[12px] leading-relaxed text-muted">
        This route does not exist in the studio. Use the sidebar to return to the overview.
      </p>
      <NavLink
        to="/"
        className="mt-5 inline-flex h-9 items-center rounded-lg border border-line bg-surface px-3.5 text-[12px] text-ink transition hover:border-accent/40 hover:text-accent-2"
      >
        Back to overview
      </NavLink>
    </div>
  );
}

export function StudioApp() {
  return (
    <ToastProvider>
      <div className="flex min-h-screen bg-bg">
        <Sidebar />
        <div className="min-w-0 flex-1">
          <MobileHeader />
          <main className="min-h-[calc(100vh-1px)] pb-10">
            <ScrollToTop />
            <ErrorBoundary label="This page failed to load">
            <Routes>
              <Route path="/" element={<DashboardPage />} />
              <Route path="/projects" element={<ProjectsPage />} />
              <Route path="/projects/new" element={<NewProjectPage />} />
              <Route path="/projects/:id" element={<WorkspacePage />} />
              <Route path="/library" element={<LibraryPage />} />
              <Route path="/queue" element={<QueuePage />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="*" element={<NotFoundPage />} />
            </Routes>
            </ErrorBoundary>
          </main>
        </div>
      </div>
    </ToastProvider>
  );
}
