import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import type {
  ColorScheme,
  Language,
  MotionBrief,
  ProjectRecord,
  RenderJob,
  SceneContent,
  SceneRecord,
  SceneType,
  SubtitleCue,
  TranscriptSegment,
  TranscriptWord,
} from "../src/shared/types";
import type {
  CreateProjectInput,
  ProjectSummary,
  RenderRecord,
  StudioSettings,
} from "../src/shared/api";
import {
  DB_PATH,
  PROJECTS_DIR,
  ensureDirs,
  ensureProjectDirs,
  projectDir,
  readJson,
  slugify,
  writeJson,
} from "./config";
import { waveformFromWav } from "./waveform";

let db: DatabaseSync;

interface ProjectRow {
  id: string;
  slug: string;
  title: string;
  topic: string;
  description: string;
  language: string;
  aspect: string;
  width: number;
  height: number;
  fps: number;
  status: string;
  script: string | null;
  voiceover: string | null;
  vo_duration_ms: number;
  lead_ms: number;
  tail_ms: number;
  subtitles: number;
  transcript: string;
  waveform: string;
  color_scheme: string | null;
  motion_brief: string | null;
  created_at: string;
  updated_at: string;
}

interface SceneRow {
  id: string;
  project_id: string;
  idx: number;
  slug: string;
  type: string;
  section: string;
  preset: string;
  background: string;
  narration: string;
  content: string;
  cues: string;
  start_ms: number | null;
  end_ms: number | null;
  audio_segment: string | null;
  audio_duration_ms: number;
  gap_after_ms: number;
  locked: number;
}

interface JobRow {
  id: string;
  project_id: string;
  kind: string;
  status: string;
  progress: number;
  message: string;
  output: string | null;
  error: string | null;
  payload: string;
  created_at: string;
  updated_at: string;
}

interface RenderRow {
  id: string;
  project_id: string;
  path: string;
  aspect: string;
  width: number;
  height: number;
  fps: number;
  duration_ms: number;
  size_bytes: number;
  created_at: string;
}

function parseJson<T>(value: string | null | undefined, fallback: T): T {
  if (!value) return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

export function initDb(): void {
  ensureDirs();
  db = new DatabaseSync(DB_PATH);
  db.exec("PRAGMA journal_mode = WAL");
  db.exec("PRAGMA foreign_keys = ON");
  db.exec(`
    CREATE TABLE IF NOT EXISTS projects (
      id TEXT PRIMARY KEY,
      slug TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      topic TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      language TEXT NOT NULL DEFAULT 'ta',
      aspect TEXT NOT NULL DEFAULT '16:9',
      width INTEGER NOT NULL DEFAULT 1920,
      height INTEGER NOT NULL DEFAULT 1080,
      fps INTEGER NOT NULL DEFAULT 30,
      status TEXT NOT NULL DEFAULT 'draft',
      script TEXT,
      voiceover TEXT,
      vo_duration_ms INTEGER NOT NULL DEFAULT 0,
      lead_ms INTEGER NOT NULL DEFAULT 850,
      tail_ms INTEGER NOT NULL DEFAULT 1600,
      subtitles INTEGER NOT NULL DEFAULT 1,
      transcript TEXT NOT NULL DEFAULT '{}',
      waveform TEXT NOT NULL DEFAULT '[]',
      color_scheme TEXT,
      motion_brief TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS scenes (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      idx INTEGER NOT NULL,
      slug TEXT NOT NULL,
      type TEXT NOT NULL,
      section TEXT NOT NULL DEFAULT '',
      preset TEXT NOT NULL DEFAULT 'slideUp',
      background TEXT NOT NULL DEFAULT 'grid',
      narration TEXT NOT NULL DEFAULT '',
      content TEXT NOT NULL DEFAULT '{}',
      cues TEXT NOT NULL DEFAULT '[]',
      start_ms INTEGER,
      end_ms INTEGER,
      audio_segment TEXT,
      audio_duration_ms INTEGER NOT NULL DEFAULT 0,
      gap_after_ms INTEGER NOT NULL DEFAULT 520,
      locked INTEGER NOT NULL DEFAULT 0
    );
    CREATE INDEX IF NOT EXISTS idx_scenes_project ON scenes(project_id, idx);

    CREATE TABLE IF NOT EXISTS jobs (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      kind TEXT NOT NULL,
      status TEXT NOT NULL,
      progress REAL NOT NULL DEFAULT 0,
      message TEXT NOT NULL DEFAULT '',
      output TEXT,
      error TEXT,
      payload TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_jobs_project ON jobs(project_id, created_at);

    CREATE TABLE IF NOT EXISTS renders (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      path TEXT NOT NULL,
      aspect TEXT NOT NULL,
      width INTEGER NOT NULL,
      height INTEGER NOT NULL,
      fps INTEGER NOT NULL,
      duration_ms INTEGER NOT NULL DEFAULT 0,
      size_bytes INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);

  // Migration: projects created before per-project color schemes.
  const projectColumns = db
    .prepare("PRAGMA table_info(projects)")
    .all() as unknown as { name: string }[];
  if (!projectColumns.some((c) => c.name === "color_scheme")) {
    db.exec("ALTER TABLE projects ADD COLUMN color_scheme TEXT");
  }
  if (!projectColumns.some((c) => c.name === "motion_brief")) {
    db.exec("ALTER TABLE projects ADD COLUMN motion_brief TEXT");
  }

  // A process restart can never leave work running.
  db.prepare(
    "UPDATE jobs SET status='error', error='Interrupted by server restart', updated_at=? WHERE status IN ('queued','running')",
  ).run(nowIso());
}

function nowIso(): string {
  return new Date().toISOString();
}

function rowToProject(row: ProjectRow): ProjectRecord {
  const transcriptRaw = parseJson<unknown>(row.transcript, {});
  let words: TranscriptWord[] = [];
  let segments: TranscriptSegment[] = [];
  if (Array.isArray(transcriptRaw)) {
    words = transcriptRaw as TranscriptWord[];
  } else if (transcriptRaw && typeof transcriptRaw === "object") {
    const parsed = transcriptRaw as { words?: TranscriptWord[]; segments?: TranscriptSegment[] };
    words = parsed.words ?? [];
    segments = parsed.segments ?? [];
  }
  const colorScheme = parseJson<ColorScheme | null>(row.color_scheme, null);
  const motionBrief = parseJson<MotionBrief | null>(row.motion_brief, null);
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    topic: row.topic,
    description: row.description,
    language: row.language as Language,
    aspect: row.aspect as ProjectRecord["aspect"],
    width: row.width,
    height: row.height,
    fps: row.fps,
    status: row.status as ProjectRecord["status"],
    script: row.script ?? undefined,
    voiceover: row.voiceover,
    voDurationMs: row.vo_duration_ms,
    leadMs: row.lead_ms,
    tailMs: row.tail_ms,
    subtitles: Boolean(row.subtitles),
    transcript: words,
    transcriptSegments: segments,
    waveform: parseJson<number[]>(row.waveform, []),
    colorScheme: colorScheme ?? undefined,
    motionBrief: motionBrief ?? undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function rowToScene(row: SceneRow): SceneRecord {
  return {
    id: row.id,
    projectId: row.project_id,
    index: row.idx,
    slug: row.slug,
    type: row.type as SceneType,
    section: row.section,
    preset: row.preset as SceneRecord["preset"],
    background: row.background,
    narration: row.narration,
    content: parseJson<SceneContent>(row.content, {}),
    cues: parseJson<SubtitleCue[]>(row.cues, []),
    startMs: row.start_ms,
    endMs: row.end_ms,
    audioSegment: row.audio_segment,
    audioDurationMs: row.audio_duration_ms,
    gapAfterMs: row.gap_after_ms,
    locked: Boolean(row.locked),
  };
}

function rowToJob(row: JobRow): RenderJob & { projectTitle?: string } {
  return {
    id: row.id,
    projectId: row.project_id,
    kind: row.kind as RenderJob["kind"],
    status: row.status as RenderJob["status"],
    progress: row.progress,
    message: row.message,
    output: row.output,
    error: row.error,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function rowToRender(row: RenderRow): RenderRecord {
  return {
    id: row.id,
    projectId: row.project_id,
    path: row.path,
    aspect: row.aspect,
    width: row.width,
    height: row.height,
    fps: row.fps,
    durationMs: row.duration_ms,
    sizeBytes: row.size_bytes,
    createdAt: row.created_at,
  };
}

// ---------------------------------------------------------------------------
// Projects
// ---------------------------------------------------------------------------

export function listProjects(): ProjectSummary[] {
  const rows = db
    .prepare(
      `SELECT p.*,
        (SELECT COUNT(*) FROM scenes s WHERE s.project_id = p.id) AS scene_count,
        (SELECT COUNT(*) FROM renders r WHERE r.project_id = p.id) AS render_count
       FROM projects p ORDER BY p.updated_at DESC`,
    )
    .all() as unknown as (ProjectRow & { scene_count: number; render_count: number })[];
  return rows.map((row) => {
    const project = rowToProject(row);
    return {
      id: project.id,
      slug: project.slug,
      title: project.title,
      topic: project.topic,
      status: project.status,
      aspect: project.aspect,
      language: project.language,
      durationMs: project.voDurationMs,
      sceneCount: row.scene_count,
      renderCount: row.render_count,
      updatedAt: project.updatedAt,
      hasAudio: Boolean(project.voiceover),
      colorScheme: project.colorScheme,
    };
  });
}

export function getProject(idOrSlug: string): ProjectRecord | null {
  const row = db
    .prepare("SELECT * FROM projects WHERE id = ? OR slug = ?")
    .get(idOrSlug, idOrSlug) as unknown as ProjectRow | undefined;
  return row ? rowToProject(row) : null;
}

/**
 * Remove a project, its scenes/jobs/renders (cascade), its working directory,
 * its served audio, and any finished MP4s that belong to it.
 */
export function deleteProject(idOrSlug: string): ProjectRecord | null {
  const project = getProject(idOrSlug);
  if (!project) return null;
  const renders = listRenders(project.id);
  db.prepare("DELETE FROM projects WHERE id = ?").run(project.id);
  fs.rmSync(projectDir(project.slug), { recursive: true, force: true });
  fs.rmSync(path.join(process.cwd(), "public", "projects", project.slug), {
    recursive: true,
    force: true,
  });
  for (const render of renders) {
    const filename = path.basename(render.path);
    if (filename && render.path.startsWith("out/")) {
      fs.rmSync(path.join(process.cwd(), "out", filename), { force: true });
    }
  }
  return project;
}

export function uniqueSlug(base: string): string {
  let slug = base;
  let counter = 2;
  while (db.prepare("SELECT 1 FROM projects WHERE slug = ?").get(slug)) {
    slug = `${base}-${counter}`;
    counter += 1;
  }
  return slug;
}

export function createProject(input: CreateProjectInput): ProjectRecord {
  const aspect = input.aspect ?? "16:9";
  const dims =
    aspect === "9:16"
      ? { width: 1080, height: 1920 }
      : aspect === "1:1"
        ? { width: 1080, height: 1080 }
        : { width: 1920, height: 1080 };
  const id = `p_${randomUUID().replace(/-/g, "").slice(0, 10)}`;
  const slug = uniqueSlug(slugify(input.title, `project-${id.slice(2, 6)}`));
  const timestamp = nowIso();
  const project: ProjectRecord = {
    id,
    slug,
    title: input.title.trim(),
    topic: input.topic.trim(),
    description: input.description?.trim() ?? "",
    language: input.language ?? "ta",
    aspect,
    width: dims.width,
    height: dims.height,
    fps: input.fps ?? 30,
    status: "draft",
    script: input.script?.trim() || undefined,
    voiceover: null,
    voDurationMs: 0,
    leadMs: 850,
    tailMs: 1600,
    subtitles: true,
    transcript: [],
    transcriptSegments: [],
    waveform: [],
    colorScheme: input.colorScheme,
    motionBrief: input.motionBrief,
    createdAt: timestamp,
    updatedAt: timestamp,
  };
  db.prepare(
    `INSERT INTO projects (id, slug, title, topic, description, language, aspect, width, height, fps,
      status, script, voiceover, vo_duration_ms, lead_ms, tail_ms, subtitles, transcript, waveform, color_scheme, motion_brief, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    project.id,
    project.slug,
    project.title,
    project.topic,
    project.description,
    project.language,
    project.aspect,
    project.width,
    project.height,
    project.fps,
    project.status,
    project.script ?? null,
    project.voiceover,
    project.voDurationMs,
    project.leadMs,
    project.tailMs,
    project.subtitles ? 1 : 0,
    JSON.stringify({ words: [], segments: [] }),
    JSON.stringify([]),
    project.colorScheme ? JSON.stringify(project.colorScheme) : null,
    project.motionBrief ? JSON.stringify(project.motionBrief) : null,
    project.createdAt,
    project.updatedAt,
  );
  ensureProjectDirs(project.slug);
  saveProject(project);
  return project;
}

export function saveProject(project: ProjectRecord): void {
  const updatedAt = nowIso();
  db.prepare(
    `UPDATE projects SET title=?, topic=?, description=?, language=?, aspect=?, width=?, height=?, fps=?,
      status=?, script=?, voiceover=?, vo_duration_ms=?, lead_ms=?, tail_ms=?, subtitles=?,
      transcript=?, waveform=?, color_scheme=?, motion_brief=?, updated_at=? WHERE id=?`,
  ).run(
    project.title,
    project.topic,
    project.description,
    project.language,
    project.aspect,
    project.width,
    project.height,
    project.fps,
    project.status,
    project.script ?? null,
    project.voiceover,
    project.voDurationMs,
    project.leadMs,
    project.tailMs,
    project.subtitles ? 1 : 0,
    JSON.stringify({
      words: project.transcript,
      segments: project.transcriptSegments ?? [],
    }),
    JSON.stringify(project.waveform),
    project.colorScheme ? JSON.stringify(project.colorScheme) : null,
    project.motionBrief ? JSON.stringify(project.motionBrief) : null,
    updatedAt,
    project.id,
  );
  project.updatedAt = updatedAt;
  writeJson(path.join(projectDir(project.slug), "project.json"), project);
}

export function patchProject(id: string, patch: Partial<ProjectRecord>): ProjectRecord {
  const current = getProject(id);
  if (!current) throw new Error("Project not found");
  const next: ProjectRecord = { ...current, ...patch, id: current.id, slug: current.slug };
  if (patch.aspect && patch.width === undefined) {
    if (patch.aspect === "9:16") {
      next.width = 1080;
      next.height = 1920;
    } else if (patch.aspect === "1:1") {
      next.width = 1080;
      next.height = 1080;
    } else {
      next.width = 1920;
      next.height = 1080;
    }
  }
  saveProject(next);
  return next;
}

// ---------------------------------------------------------------------------
// Scenes
// ---------------------------------------------------------------------------

export function listScenes(projectId: string): SceneRecord[] {
  const rows = db
    .prepare("SELECT * FROM scenes WHERE project_id = ? ORDER BY idx ASC")
    .all(projectId) as unknown as SceneRow[];
  return rows.map(rowToScene);
}

export function getScene(id: string): SceneRecord | null {
  const row = db.prepare("SELECT * FROM scenes WHERE id = ?").get(id) as unknown as SceneRow | undefined;
  return row ? rowToScene(row) : null;
}

function insertScene(scene: SceneRecord): void {
  db.prepare(
    `INSERT INTO scenes (id, project_id, idx, slug, type, section, preset, background, narration,
      content, cues, start_ms, end_ms, audio_segment, audio_duration_ms, gap_after_ms, locked)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    scene.id,
    scene.projectId,
    scene.index,
    scene.slug,
    scene.type,
    scene.section,
    scene.preset,
    scene.background,
    scene.narration,
    JSON.stringify(scene.content),
    JSON.stringify(scene.cues),
    scene.startMs ?? null,
    scene.endMs ?? null,
    scene.audioSegment,
    scene.audioDurationMs,
    scene.gapAfterMs,
    scene.locked ? 1 : 0,
  );
}

export function saveScenes(projectId: string, scenes: SceneRecord[]): SceneRecord[] {
  const ordered = [...scenes].sort((a, b) => a.index - b.index).map((scene, index) => ({
    ...scene,
    projectId,
    index,
  }));
  db.exec("BEGIN");
  try {
    db.prepare("DELETE FROM scenes WHERE project_id = ?").run(projectId);
    ordered.forEach(insertScene);
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
  const project = getProject(projectId);
  if (project) {
    writeJson(path.join(projectDir(project.slug), "storyboard", "scenes.json"), ordered);
  }
  return ordered;
}

export function updateScene(id: string, patch: Partial<SceneRecord>): SceneRecord {
  const current = getScene(id);
  if (!current) throw new Error("Scene not found");
  const next: SceneRecord = { ...current, ...patch, id: current.id, projectId: current.projectId };
  db.prepare(
    `UPDATE scenes SET narration=?, preset=?, type=?, section=?, background=?, content=?, cues=?,
      start_ms=?, end_ms=?, audio_segment=?, audio_duration_ms=?, gap_after_ms=?, locked=? WHERE id=?`,
  ).run(
    next.narration,
    next.preset,
    next.type,
    next.section,
    next.background,
    JSON.stringify(next.content),
    JSON.stringify(next.cues),
    next.startMs ?? null,
    next.endMs ?? null,
    next.audioSegment,
    next.audioDurationMs,
    next.gapAfterMs,
    next.locked ? 1 : 0,
    next.id,
  );
  return next;
}

// ---------------------------------------------------------------------------
// Jobs & renders
// ---------------------------------------------------------------------------

export function createJob(
  projectId: string,
  kind: RenderJob["kind"],
  payload: Record<string, unknown> = {},
  message = "Queued",
): RenderJob {
  const timestamp = nowIso();
  const job: RenderJob = {
    id: `j_${randomUUID().replace(/-/g, "").slice(0, 10)}`,
    projectId,
    kind,
    status: "queued",
    progress: 0,
    message,
    output: null,
    error: null,
    createdAt: timestamp,
    updatedAt: timestamp,
  };
  db.prepare(
    "INSERT INTO jobs (id, project_id, kind, status, progress, message, output, error, payload, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
  ).run(
    job.id,
    job.projectId,
    job.kind,
    job.status,
    job.progress,
    job.message,
    job.output,
    job.error,
    JSON.stringify(payload),
    job.createdAt,
    job.updatedAt,
  );
  return job;
}

export function updateJob(
  id: string,
  patch: Partial<Pick<RenderJob, "status" | "progress" | "message" | "output" | "error">>,
): RenderJob {
  const current = getJob(id);
  if (!current) throw new Error("Job not found");
  const next = { ...current, ...patch, updatedAt: nowIso() };
  db.prepare(
    "UPDATE jobs SET status=?, progress=?, message=?, output=?, error=?, updated_at=? WHERE id=?",
  ).run(
    next.status,
    Math.max(0, Math.min(100, next.progress)),
    next.message,
    next.output,
    next.error,
    next.updatedAt,
    id,
  );
  return next;
}

export function getJob(id: string): RenderJob | null {
  const row = db.prepare("SELECT * FROM jobs WHERE id = ?").get(id) as unknown as JobRow | undefined;
  return row ? rowToJob(row) : null;
}

export function getJobPayload(id: string): Record<string, unknown> {
  const row = db.prepare("SELECT payload FROM jobs WHERE id = ?").get(id) as unknown as
    | { payload: string }
    | undefined;
  return parseJson<Record<string, unknown>>(row?.payload, {});
}

export function listJobs(projectId?: string, limit = 60): (RenderJob & { projectTitle?: string })[] {
  const rows = projectId
    ? (db
        .prepare(
          `SELECT j.*, p.title AS project_title FROM jobs j JOIN projects p ON p.id = j.project_id
           WHERE j.project_id = ? ORDER BY j.created_at DESC LIMIT ?`,
        )
        .all(projectId, limit) as unknown as (JobRow & { project_title: string })[])
    : (db
        .prepare(
          `SELECT j.*, p.title AS project_title FROM jobs j JOIN projects p ON p.id = j.project_id
           ORDER BY j.created_at DESC LIMIT ?`,
        )
        .all(limit) as unknown as (JobRow & { project_title: string })[]);
  return rows.map((row) => ({ ...rowToJob(row), projectTitle: row.project_title }));
}

export function addRender(render: Omit<RenderRecord, "id" | "createdAt">): RenderRecord {
  const record: RenderRecord = {
    ...render,
    id: `r_${randomUUID().replace(/-/g, "").slice(0, 10)}`,
    createdAt: nowIso(),
  };
  db.prepare(
    "INSERT INTO renders (id, project_id, path, aspect, width, height, fps, duration_ms, size_bytes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
  ).run(
    record.id,
    record.projectId,
    record.path,
    record.aspect,
    record.width,
    record.height,
    record.fps,
    record.durationMs,
    record.sizeBytes,
    record.createdAt,
  );
  return record;
}

export function listRenders(projectId: string): RenderRecord[] {
  const rows = db
    .prepare("SELECT * FROM renders WHERE project_id = ? ORDER BY created_at DESC")
    .all(projectId) as unknown as RenderRow[];
  return rows.map(rowToRender);
}

/** Every finished MP4 on this machine, newest first, with project context. */
export function listAllRenders(): (RenderRecord & {
  projectTitle: string;
  projectSlug: string;
  aspectSetting: string;
})[] {
  const rows = db
    .prepare(
      `SELECT r.*, p.title AS project_title, p.slug AS project_slug, p.aspect AS project_aspect
       FROM renders r JOIN projects p ON p.id = r.project_id
       ORDER BY r.created_at DESC`,
    )
    .all() as unknown as (RenderRow & {
    project_title: string;
    project_slug: string;
    project_aspect: string;
  })[];
  return rows.map((row) => ({
    ...rowToRender(row),
    projectTitle: row.project_title,
    projectSlug: row.project_slug,
    aspectSetting: row.project_aspect,
  }));
}

// ---------------------------------------------------------------------------
// Settings
// ---------------------------------------------------------------------------

const SETTINGS_DEFAULTS: StudioSettings = {
  whisperModel: process.env.WHISPER_MODEL || "medium",
  renderConcurrency: 2,
  defaultAspect: "16:9",
  llmProvider: "auto",
};

export function getSettings(): StudioSettings {
  const rows = db.prepare("SELECT key, value FROM settings").all() as unknown as { key: string; value: string }[];
  const stored: Record<string, string> = {};
  rows.forEach((row) => {
    stored[row.key] = row.value;
  });
  return {
    whisperModel: stored.whisperModel ?? SETTINGS_DEFAULTS.whisperModel,
    renderConcurrency: Number(stored.renderConcurrency ?? SETTINGS_DEFAULTS.renderConcurrency),
    defaultAspect: (stored.defaultAspect ?? SETTINGS_DEFAULTS.defaultAspect) as StudioSettings["defaultAspect"],
    llmProvider: (stored.llmProvider ?? SETTINGS_DEFAULTS.llmProvider) as StudioSettings["llmProvider"],
  };
}

export function updateSettings(patch: Partial<StudioSettings>): StudioSettings {
  const current = getSettings();
  const next: StudioSettings = { ...current, ...patch };
  const statement = db.prepare(
    "INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
  );
  statement.run("whisperModel", next.whisperModel);
  statement.run("renderConcurrency", String(next.renderConcurrency));
  statement.run("defaultAspect", next.defaultAspect);
  statement.run("llmProvider", next.llmProvider);
  return next;
}

// ---------------------------------------------------------------------------
// Demo seed
// ---------------------------------------------------------------------------

interface DemoStoryboard {
  project: {
    title: string;
    topic: string;
    description: string;
    language: string;
    aspect: string;
    width: number;
    height: number;
    fps: number;
    voice: string;
  };
  scenes: {
    slug: string;
    type: string;
    section: string;
    preset: string;
    background: string;
    narration: string;
    content: SceneContent;
  }[];
}

interface DemoTiming {
  duration: number;
  voice: string;
  scenes: {
    slug: string;
    start: number;
    end: number;
    duration: number;
    voStart: number;
    audioDuration: number;
    cues: SubtitleCue[];
  }[];
}

export function seedDemo(): { seeded: boolean; project: ProjectRecord | null } {
  const existing = getProject("demo");
  if (existing) return { seeded: false, project: existing };

  const storyboard = readJson<DemoStoryboard | null>(
    path.join(process.cwd(), "content", "demo-storyboard.json"),
    null,
  );
  const timing = readJson<DemoTiming | null>(path.join(process.cwd(), "content", "demo-vo.json"), null);
  if (!storyboard || !timing) return { seeded: false, project: null };

  const timestamp = nowIso();
  const voiceoverRelative = "projects/demo/audio/voiceover.wav";
  const voiceoverAbsolute = path.join(PROJECTS_DIR, "demo", "audio", "voiceover.wav");
  ensureProjectDirs("demo");
  const publicAudio = path.join(process.cwd(), "public", "projects", "demo", "audio", "voiceover.wav");
  // Fresh clones ship only the public demo WAV; restore the private copy from
  // it so waveform peaks and renders work without regenerating audio.
  if (!fs.existsSync(voiceoverAbsolute) && fs.existsSync(publicAudio)) {
    fs.mkdirSync(path.dirname(voiceoverAbsolute), { recursive: true });
    fs.copyFileSync(publicAudio, voiceoverAbsolute);
  }
  const waveform = fs.existsSync(voiceoverAbsolute) ? waveformFromWav(voiceoverAbsolute, 1600) : [];
  if (fs.existsSync(voiceoverAbsolute)) {
    fs.mkdirSync(path.dirname(publicAudio), { recursive: true });
    fs.copyFileSync(voiceoverAbsolute, publicAudio);
  }

  const segments: TranscriptSegment[] = timing.scenes.map((scene) => {
    const words = scene.cues.flatMap((cue) =>
      cue.words.map((word) => ({
        text: word.text,
        start: scene.start + word.start,
        end: scene.start + word.end,
      })),
    );
    return {
      text: scene.cues.map((cue) => cue.text).join(" "),
      start: scene.start,
      end: scene.end,
      words,
    };
  });

  const project: ProjectRecord = {
    id: "demo",
    slug: "demo",
    title: storyboard.project.title,
    topic: storyboard.project.topic,
    description: storyboard.project.description,
    language: storyboard.project.language as Language,
    aspect: storyboard.project.aspect as ProjectRecord["aspect"],
    width: storyboard.project.width,
    height: storyboard.project.height,
    fps: storyboard.project.fps,
    status: "storyboard",
    script: undefined,
    voiceover: voiceoverRelative,
    voDurationMs: Math.round(timing.duration * 1000),
    leadMs: 850,
    tailMs: 1600,
    subtitles: true,
    transcript: segments.flatMap((segment) => segment.words),
    transcriptSegments: segments,
    waveform,
    createdAt: timestamp,
    updatedAt: timestamp,
  };

  db.prepare(
    `INSERT INTO projects (id, slug, title, topic, description, language, aspect, width, height, fps,
      status, script, voiceover, vo_duration_ms, lead_ms, tail_ms, subtitles, transcript, waveform, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    project.id,
    project.slug,
    project.title,
    project.topic,
    project.description,
    project.language,
    project.aspect,
    project.width,
    project.height,
    project.fps,
    project.status,
    null,
    project.voiceover,
    project.voDurationMs,
    project.leadMs,
    project.tailMs,
    1,
    JSON.stringify({ words: project.transcript, segments: project.transcriptSegments ?? [] }),
    JSON.stringify(project.waveform),
    project.createdAt,
    project.updatedAt,
  );

  const scenes: SceneRecord[] = storyboard.scenes.map((scene, index) => {
    const t = timing.scenes.find((item) => item.slug === scene.slug)!;
    return {
      id: `sc_demo_${scene.slug}`,
      projectId: project.id,
      index,
      slug: scene.slug,
      type: scene.type as SceneType,
      section: scene.section,
      preset: scene.preset as SceneRecord["preset"],
      background: scene.background,
      narration: scene.narration,
      content: scene.content,
      cues: t.cues,
      startMs: Math.round(t.start * 1000),
      endMs: Math.round(t.end * 1000),
      audioSegment: `projects/demo/audio/segments/b${String(index + 1).padStart(2, "0")}.wav`,
      audioDurationMs: Math.round(t.audioDuration * 1000),
      gapAfterMs: 520,
      locked: false,
    };
  });
  saveScenes(project.id, scenes);
  saveProject(project);
  writeJson(path.join(projectDir(project.slug), "transcript", "transcript.json"), {
    language: project.language,
    duration: timing.duration,
    segments,
  });
  return { seeded: true, project };
}
