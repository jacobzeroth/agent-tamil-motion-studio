import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import express from "express";
import type { NextFunction, Request, Response } from "express";
import cors from "cors";
import multer from "multer";
import type { Aspect, ColorScheme, ProjectRecord, SceneRecord, SceneType, SubtitleCue } from "../src/shared/types";
import { PRESETS, SCENE_TYPES } from "../src/shared/types";
import { parseColorScheme } from "../src/shared/colors";
import type {
  CreateProjectInput,
  Health,
  ProjectDetail,
  ProviderId,
  StudioSettings,
} from "../src/shared/api";
import {
  DATA_DIR,
  OUT_DIR,
  PORT,
  PUBLIC_PROJECTS_DIR,
  ROOT,
  ensureDirs,
  projectDir,
  writeJson,
} from "./config";
import { ffmpegAvailable, ffprobeAvailable, probe, toCanonicalWav } from "./ffmpeg";
import { resolveProvider, providerStatuses } from "./llm";
import { balancedLines, planStoryboard } from "./planner";
import { enqueueRender, renderQueueState } from "./render";
import { buildSrt } from "./srt";
import {
  addRender,
  createJob,
  createProject,
  deleteProject,
  getJob,
  getProject,
  getScene,
  getSettings,
  initDb,
  listAllRenders,
  listJobs,
  listProjects,
  listRenders,
  listScenes,
  patchProject,
  saveProject,
  saveScenes,
  seedDemo,
  updateJob,
  updateScene,
  updateSettings,
} from "./store";
import { transcribeAudio, whisperInstalled } from "./transcribe";
import { buildTimeline, getCompositionId } from "../src/shared/timeline";
import { wavDurationMs, waveformFromWav } from "./waveform";

ensureDirs();
initDb();
const seeded = seedDemo();

const app = express();
app.disable("x-powered-by");
app.use(cors());
app.use(express.json({ limit: "6mb" }));

const UPLOAD_DIR = path.join(DATA_DIR, "uploads");
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const upload = multer({
  dest: UPLOAD_DIR,
  limits: { fileSize: 1024 * 1024 * 1024 },
});

// Static media. `/projects/<slug>/audio/voiceover.wav` is what Remotion's
// staticFile() addresses in the browser Player and in renders.
app.use(
  "/projects",
  express.static(PUBLIC_PROJECTS_DIR, {
    fallthrough: true,
    // `/projects/<id>` is an SPA route; never turn it into a directory
    // redirect when the audio folder happens to exist.
    redirect: false,
    setHeaders: (res) => {
      res.setHeader("Cache-Control", "no-store");
    },
  }),
);
app.use(
  "/files",
  express.static(OUT_DIR, {
    fallthrough: true,
    setHeaders: (res) => {
      res.setHeader("Cache-Control", "no-store");
    },
  }),
);

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const ASPECTS: Aspect[] = ["16:9", "9:16", "1:1"];

function aspectDims(aspect: Aspect): { width: number; height: number } {
  if (aspect === "9:16") return { width: 1080, height: 1920 };
  if (aspect === "1:1") return { width: 1080, height: 1080 };
  return { width: 1920, height: 1080 };
}

function parseAspect(value: unknown, fallback: Aspect): Aspect {
  return typeof value === "string" && ASPECTS.includes(value as Aspect)
    ? (value as Aspect)
    : fallback;
}

function detailFor(projectId: string): ProjectDetail | null {
  const project = getProject(projectId);
  if (!project) return null;
  return {
    project,
    scenes: listScenes(project.id),
    jobs: listJobs(project.id, 12),
    renders: listRenders(project.id),
  };
}

function fail(res: Response, status: number, message: string): void {
  res.status(status).json({ error: message });
}

function requireProject(req: Request, res: Response): ProjectRecord | null {
  const project = getProject(req.params.id);
  if (!project) {
    fail(res, 404, "Project not found.");
    return null;
  }
  return project;
}

function stringField(value: unknown, max = 4000): string | undefined {
  return typeof value === "string" ? value.slice(0, max) : undefined;
}

function normalizeCues(input: unknown): SubtitleCue[] {
  if (!Array.isArray(input)) return [];
  return input
    .map((item) => {
      if (!item || typeof item !== "object") return null;
      const record = item as Record<string, unknown>;
      const text = stringField(record.text, 500)?.trim() ?? "";
      if (!text) return null;
      const start = Math.max(0, Number(record.start) || 0);
      const end = Math.max(start + 0.2, Number(record.end) || start + 1);
      const lines = Array.isArray(record.lines)
        ? record.lines.filter((line): line is string => typeof line === "string" && line.trim().length > 0).slice(0, 2)
        : balancedLines(text);
      const words = Array.isArray(record.words)
        ? record.words
            .map((word) => {
              if (!word || typeof word !== "object") return null;
              const entry = word as Record<string, unknown>;
              const wordText = stringField(entry.text, 120)?.trim() ?? "";
              if (!wordText) return null;
              return {
                text: wordText,
                start: Math.max(0, Number(entry.start) || 0),
                end: Math.max(0, Number(entry.end) || 0),
              };
            })
            .filter((word): word is { text: string; start: number; end: number } => Boolean(word))
        : [];
      return {
        text,
        start: Math.round(start * 1000) / 1000,
        end: Math.round(end * 1000) / 1000,
        lines: lines.length ? lines : balancedLines(text),
        words,
      };
    })
    .filter((cue): cue is SubtitleCue => cue !== null);
}

// Whisper availability is allowed to be stale for a minute: importing it
// spawns Python, which is not free.
let whisperCache: { value: boolean; at: number } | null = null;
function whisperReady(): boolean {
  if (whisperCache && Date.now() - whisperCache.at < 60_000) return whisperCache.value;
  const value = whisperInstalled();
  whisperCache = { value, at: Date.now() };
  return value;
}

async function runAnalyzeJob(jobId: string, projectId: string, model: string): Promise<void> {
  const project = getProject(projectId);
  if (!project) {
    updateJob(jobId, { status: "error", error: "Project disappeared.", message: "Analysis failed" });
    return;
  }

  try {
    updateJob(jobId, { status: "running", progress: 2, message: "Preparing audio" });
    const audioFile = path.join(projectDir(project.slug), "audio", "voiceover.wav");
    if (!fs.existsSync(audioFile)) throw new Error("Voice-over file is missing.");

    const outcome = await transcribeAudio(project.slug, audioFile, {
      model,
      language: project.language.startsWith("ta") ? "ta" : "auto",
      onProgress: (progress, message) => {
        updateJob(jobId, { status: "running", progress, message });
      },
    });

    if (!outcome.segments.length || !outcome.words.length) {
      throw new Error(
        "No speech was detected in the audio. Check the recording, or write a script and use the script-based storyboard.",
      );
    }

    const transcriptPath = path.join(projectDir(project.slug), "transcript", "transcript.json");
    writeJson(transcriptPath, {
      language: outcome.result.language,
      duration: outcome.durationMs / 1000,
      engine: outcome.result.engine,
      model: outcome.result.model,
      segments: outcome.segments,
    });

    const analyzed: ProjectRecord = {
      ...project,
      status: "analyzed",
      transcript: outcome.words,
      transcriptSegments: outcome.segments,
      voDurationMs: Math.max(project.voDurationMs, outcome.durationMs),
      waveform: project.waveform.length
        ? project.waveform
        : waveformFromWav(audioFile, 1600),
    };
    saveProject(analyzed);
    updateJob(jobId, {
      status: "running",
      progress: 71,
      message: `${outcome.segments.length} transcript segments · writing storyboard`,
    });

    const settings = getSettings();
    const provider = resolveProvider(settings);
    const plan = await planStoryboard(analyzed, {
      segments: outcome.segments,
      provider,
      lockedScenes: [],
      motionBrief: analyzed.motionBrief,
      onProgress: (progress, message) => {
        updateJob(jobId, { status: "running", progress, message });
      },
    });

    const scenes = saveScenes(analyzed.id, plan.scenes);
    writeJson(path.join(projectDir(project.slug), "storyboard", "storyboard.json"), {
      planner: plan.planner,
      warnings: plan.warnings,
      scenes,
    });
    saveProject({ ...analyzed, status: "storyboard" });

    updateJob(jobId, {
      status: "done",
      progress: 100,
      message: `${scenes.length} scenes · ${plan.planner}${plan.warnings.length ? " · check notes" : ""}`,
      output: plan.planner,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const current = getProject(project.id);
    if (current) saveProject({ ...current, status: "error" });
    updateJob(jobId, {
      status: "error",
      progress: 0,
      message: "Analysis failed",
      error: message,
    });
  }
}

// ---------------------------------------------------------------------------
// Health, settings, providers
// ---------------------------------------------------------------------------

app.get("/api/health", async (_req, res) => {
  const settings = getSettings();
  const providers = providerStatuses();
  const active = resolveProvider(settings);
  const health: Health = {
    ok: true,
    version: process.env.npm_package_version || "0.1.0",
    node: process.version,
    ffmpeg: ffmpegAvailable(),
    ffprobe: ffprobeAvailable(),
    whisper: whisperReady(),
    database: true,
    providers,
    activeProvider: (active ?? "auto") as ProviderId,
  };
  res.json(health);
});

app.get("/api/settings", (_req, res) => {
  res.json(getSettings());
});

app.patch("/api/settings", (req, res) => {
  const patch: Partial<StudioSettings> = {};
  const body = req.body as Record<string, unknown>;
  if (typeof body.whisperModel === "string" && body.whisperModel.trim()) {
    patch.whisperModel = body.whisperModel.trim().slice(0, 40);
  }
  if (body.renderConcurrency !== undefined) {
    const value = Number(body.renderConcurrency);
    if (Number.isFinite(value)) patch.renderConcurrency = Math.max(1, Math.min(4, Math.round(value)));
  }
  if (typeof body.defaultAspect === "string" && ASPECTS.includes(body.defaultAspect as Aspect)) {
    patch.defaultAspect = body.defaultAspect as Aspect;
  }
  if (typeof body.llmProvider === "string") {
    const allowed: ProviderId[] = ["auto", "openai", "anthropic", "gemini", "ollama", "mock"];
    if (allowed.includes(body.llmProvider as ProviderId)) {
      patch.llmProvider = body.llmProvider as ProviderId;
    }
  }
  res.json(updateSettings(patch));
});

app.get("/api/providers", (_req, res) => {
  res.json({
    providers: providerStatuses(),
    activeProvider: resolveProvider(getSettings()) ?? "auto",
  });
});

// ---------------------------------------------------------------------------
// Projects
// ---------------------------------------------------------------------------

app.get("/api/projects", (_req, res) => {
  res.json(listProjects());
});

app.post("/api/projects", (req, res) => {
  const body = req.body as Record<string, unknown>;
  const title = stringField(body.title, 140)?.trim();
  const topic = stringField(body.topic, 240)?.trim() || title;
  if (!title) return fail(res, 400, "A project title is required.");
  if (!topic) return fail(res, 400, "A topic is required.");
  const language = body.language === "en" || body.language === "ta-en" ? body.language : "ta";
  const aspect = parseAspect(body.aspect, getSettings().defaultAspect);
  const fps = body.fps === 25 || body.fps === 24 ? Number(body.fps) : 30;
  const input: CreateProjectInput = {
    title,
    topic,
    description: stringField(body.description, 1000)?.trim(),
    language,
    aspect,
    fps,
    script: stringField(body.script, 20000),
    colorScheme: parseColorScheme(body.colorScheme) ?? undefined,
    motionBrief: body.motionBrief ? JSON.parse(JSON.stringify(body.motionBrief)) : undefined,
  };
  const project = createProject(input);
  res.status(201).json(detailFor(project.id));
});

app.get("/api/projects/:id", (req, res) => {
  const detail = detailFor(req.params.id);
  if (!detail) return fail(res, 404, "Project not found.");
  res.json(detail);
});

app.delete("/api/projects/:id", (req, res) => {
  const project = requireProject(req, res);
  if (!project) return;
  if (project.slug === "demo") {
    return fail(res, 400, "The demo project cannot be deleted. Duplicate it instead.");
  }
  const removed = deleteProject(project.id);
  if (!removed) return fail(res, 404, "Project not found.");
  res.json({ ok: true, project: removed });
});

app.patch("/api/projects/:id", (req, res) => {
  const project = requireProject(req, res);
  if (!project) return;
  const body = req.body as Record<string, unknown>;
  const patch: Partial<ProjectRecord> = {};
  if (typeof body.title === "string" && body.title.trim()) patch.title = body.title.trim().slice(0, 140);
  if (typeof body.topic === "string" && body.topic.trim()) patch.topic = body.topic.trim().slice(0, 240);
  if (typeof body.description === "string") patch.description = body.description.slice(0, 1000);
  if (body.language === "ta" || body.language === "en" || body.language === "ta-en") {
    patch.language = body.language;
  }
  if (typeof body.script === "string") patch.script = body.script.slice(0, 20000);
  if (typeof body.subtitles === "boolean") patch.subtitles = body.subtitles;
  if (body.leadMs !== undefined) {
    const value = Number(body.leadMs);
    if (Number.isFinite(value)) patch.leadMs = Math.max(0, Math.min(10_000, Math.round(value)));
  }
  if (body.tailMs !== undefined) {
    const value = Number(body.tailMs);
    if (Number.isFinite(value)) patch.tailMs = Math.max(0, Math.min(10_000, Math.round(value)));
  }
  if (typeof body.aspect === "string" && ASPECTS.includes(body.aspect as Aspect)) {
    patch.aspect = body.aspect as Aspect;
    const dims = aspectDims(patch.aspect);
    patch.width = dims.width;
    patch.height = dims.height;
  }
  if (body.fps !== undefined) {
    const fps = Number(body.fps);
    if (fps === 24 || fps === 25 || fps === 30 || fps === 60) patch.fps = fps;
  }
  if (body.colorScheme !== undefined) {
    // Merge over the stored scheme so partial updates keep custom neutrals.
    // A bare accent change re-derives its tints instead of keeping stale ones.
    if (body.colorScheme === null) {
      patch.colorScheme = undefined;
    } else if (body.colorScheme && typeof body.colorScheme === "object") {
      const incoming = body.colorScheme as Record<string, unknown>;
      const merged: Record<string, unknown> = {
        ...(project.colorScheme ?? {}),
        ...incoming,
      };
      if ("accent" in incoming) {
        if (!("accent2" in incoming)) delete merged.accent2;
        if (!("accentSoft" in incoming)) delete merged.accentSoft;
        if (!("accentLine" in incoming)) delete merged.accentLine;
      }
      patch.colorScheme = parseColorScheme(merged) ?? undefined;
    }
  }
  if (body.motionBrief !== undefined) {
    if (body.motionBrief === null) {
      patch.motionBrief = undefined;
    } else if (body.motionBrief && typeof body.motionBrief === "object") {
      patch.motionBrief = JSON.parse(JSON.stringify(body.motionBrief));
    }
  }
  patchProject(project.id, patch);
  res.json(detailFor(project.id));
});

// Upload a voice-over or any audio/video file; FFmpeg extracts the audio.
app.post("/api/projects/:id/audio", upload.single("file"), async (req, res) => {
  const project = requireProject(req, res);
  if (!project) {
    if (req.file) fs.rmSync(req.file.path, { force: true });
    return;
  }
  if (!req.file) return fail(res, 400, "Attach an audio or video file in the `file` field.");

  try {
    const info = await probe(req.file.path);
    if (!info.hasAudio) throw new Error("The uploaded file has no audio track.");

    const audioDir = path.join(projectDir(project.slug), "audio");
    fs.mkdirSync(audioDir, { recursive: true });
    const canonical = path.join(audioDir, "voiceover.wav");
    await toCanonicalWav(req.file.path, canonical);

    const publicAudio = path.join(PUBLIC_PROJECTS_DIR, project.slug, "audio", "voiceover.wav");
    fs.mkdirSync(path.dirname(publicAudio), { recursive: true });
    fs.copyFileSync(canonical, publicAudio);

    const durationMs = wavDurationMs(canonical);
    if (durationMs < 500) throw new Error("The uploaded audio is shorter than 0.5 seconds.");
    const waveform = waveformFromWav(canonical, 1800);

    // A new recording invalidates every prior scene and transcript.
    saveScenes(project.id, []);
    saveProject({
      ...project,
      voiceover: `projects/${project.slug}/audio/voiceover.wav`,
      voDurationMs: durationMs,
      waveform,
      transcript: [],
      transcriptSegments: [],
      status: "draft",
    });
    writeJson(path.join(projectDir(project.slug), "transcript", "transcript.json"), {
      language: project.language,
      duration: durationMs / 1000,
      segments: [],
    });

    res.json({
      ...detailFor(project.id)!,
      media: {
        durationMs,
        width: info.width,
        height: info.height,
        sourceHasVideo: info.hasVideo,
      },
    });
  } catch (error) {
    fail(res, 400, error instanceof Error ? error.message : String(error));
  } finally {
    if (req.file) fs.rmSync(req.file.path, { force: true });
  }
});

// Transcribe + plan as a background job.
app.post("/api/projects/:id/analyze", (req, res) => {
  const project = requireProject(req, res);
  if (!project) return;
  if (!project.voiceover) return fail(res, 400, "Upload a voice-over before analyzing.");
  const existing = listJobs(project.id, 5).find(
    (job) => job.kind === "analyze" && (job.status === "queued" || job.status === "running"),
  );
  if (existing) return res.status(202).json(existing);

  const body = req.body as Record<string, unknown>;
  const model =
    (typeof body.model === "string" && body.model.trim()) ||
    getSettings().whisperModel ||
    "small";
  const job = createJob(project.id, "analyze", { model }, "Queued for transcription");
  void runAnalyzeJob(job.id, project.id, model);
  res.status(202).json(job);
});

// Re-plan from the existing transcript, or from the script when no transcript
// exists. Locked scenes survive this call.
app.post("/api/projects/:id/storyboard", async (req, res) => {
  const project = requireProject(req, res);
  if (!project) return;

  try {
    const body = req.body as Record<string, unknown>;
    const useLlm = body.useLlm !== false;
    const provider = useLlm ? resolveProvider(getSettings()) : null;
    const scenes = listScenes(project.id);
    const plan = await planStoryboard(project, {
      segments: project.transcriptSegments,
      provider,
      lockedScenes: scenes,
      useLlm,
      motionBrief: project.motionBrief,
    });
    saveScenes(project.id, plan.scenes);
    saveProject({ ...project, status: "storyboard" });
    writeJson(path.join(projectDir(project.slug), "storyboard", "storyboard.json"), {
      planner: plan.planner,
      warnings: plan.warnings,
      scenes: plan.scenes,
    });
    res.json({
      project: getProject(project.id),
      scenes: listScenes(project.id),
      planner: plan.planner,
      warnings: plan.warnings,
    });
  } catch (error) {
    fail(res, 400, error instanceof Error ? error.message : String(error));
  }
});

app.get("/api/projects/:id/timeline", (req, res) => {
  const project = requireProject(req, res);
  if (!project) return;
  const scenes = listScenes(project.id);
  if (!scenes.length) return fail(res, 400, "This project has no scenes yet.");
  const aspect = parseAspect(req.query.aspect, project.aspect);
  const dims = aspectDims(aspect);
  const projectForAspect: ProjectRecord =
    aspect === project.aspect
      ? project
      : { ...project, aspect, width: dims.width, height: dims.height };
  const timeline = buildTimeline(projectForAspect, scenes);
  res.json({
    ...timeline,
    compositionId: getCompositionId(aspect),
  });
});

app.get("/api/projects/:id/waveform", (req, res) => {
  const project = requireProject(req, res);
  if (!project) return;
  res.json({
    durationMs: project.voDurationMs,
    peaks: project.waveform,
    sampleRate: 48000,
  });
});

app.get("/api/projects/:id/transcript", (req, res) => {
  const project = requireProject(req, res);
  if (!project) return;
  res.json({
    language: project.language,
    duration: project.voDurationMs / 1000,
    words: project.transcript,
    segments: project.transcriptSegments ?? [],
  });
});

app.get("/api/projects/:id/srt", (req, res) => {
  const project = requireProject(req, res);
  if (!project) return;
  const scenes = listScenes(project.id);
  if (!scenes.length) return fail(res, 400, "This project has no scenes yet.");
  const timeline = buildTimeline(project, scenes);
  res.setHeader("Content-Type", "text/plain; charset=utf-8");
  res.setHeader("Content-Disposition", `attachment; filename="${project.slug}.srt"`);
  res.send(buildSrt(timeline));
});

app.get("/api/projects/:id/scenes", (req, res) => {
  const project = requireProject(req, res);
  if (!project) return;
  res.json(listScenes(project.id));
});

app.get("/api/projects/:id/jobs", (req, res) => {
  const project = requireProject(req, res);
  if (!project) return;
  res.json(listJobs(project.id, 40));
});

app.get("/api/projects/:id/renders", (req, res) => {
  const project = requireProject(req, res);
  if (!project) return;
  res.json(listRenders(project.id));
});

// ---------------------------------------------------------------------------
// Scenes
// ---------------------------------------------------------------------------

app.patch("/api/scenes/:id", (req, res) => {
  const body = req.body as Record<string, unknown>;
  const scene = getScene(req.params.id);
  if (!scene) return fail(res, 404, "Scene not found.");

  const patch: Partial<SceneRecord> = {};
  if (typeof body.narration === "string") patch.narration = body.narration.slice(0, 4000);
  if (typeof body.type === "string" && SCENE_TYPES.includes(body.type as SceneType)) {
    patch.type = body.type as SceneType;
  }
  if (typeof body.preset === "string" && PRESETS.includes(body.preset as SceneRecord["preset"])) {
    patch.preset = body.preset as SceneRecord["preset"];
  }
  if (typeof body.background === "string") patch.background = body.background.slice(0, 40);
  if (body.content && typeof body.content === "object" && !Array.isArray(body.content)) {
    patch.content = { ...scene.content, ...(body.content as Record<string, unknown>) };
  }
  if (Array.isArray(body.cues)) patch.cues = normalizeCues(body.cues);
  if (typeof body.locked === "boolean") patch.locked = body.locked;
  if (typeof body.section === "string") patch.section = body.section.slice(0, 60);

  const updated = updateScene(scene.id, patch);
  res.json(updated);
});

// ---------------------------------------------------------------------------
// Jobs, renders, queue
// ---------------------------------------------------------------------------

app.get("/api/jobs", (req, res) => {
  const limit = Math.max(1, Math.min(200, Number(req.query.limit) || 60));
  res.json(listJobs(undefined, limit));
});

app.get("/api/renders", (_req, res) => {
  res.json(listAllRenders());
});

app.get("/api/jobs/:id", (req, res) => {
  const job = getJob(req.params.id);
  if (!job) return fail(res, 404, "Job not found.");
  res.json(job);
});

app.get("/api/queue", (_req, res) => {
  res.json(renderQueueState());
});

app.post("/api/projects/:id/render", (req, res) => {
  const project = requireProject(req, res);
  if (!project) return;
  const body = req.body as Record<string, unknown>;
  const aspect = parseAspect(body.aspect, project.aspect);
  try {
    const job = enqueueRender(project.id, aspect);
    res.status(202).json(job);
  } catch (error) {
    fail(res, 400, error instanceof Error ? error.message : String(error));
  }
});

// ---------------------------------------------------------------------------
// Startup
// ---------------------------------------------------------------------------

app.use("/api", (_req, res) => {
  res.status(404).json({ error: "Unknown API route." });
});

// Production: `npm run build` writes the SPA to dist/. Serve it from the same
// origin as the API so the studio runs as one process outside Vite. Dev keeps
// using the Vite server (5173) with its /api proxy.
const DIST_DIR = path.join(ROOT, "dist");
if (fs.existsSync(path.join(DIST_DIR, "index.html"))) {
  app.use(express.static(DIST_DIR));
  app.get("*", (_req, res) => {
    res.sendFile(path.join(DIST_DIR, "index.html"));
  });
}

app.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
  console.error("[api] unhandled error:", error);
  if (res.headersSent) return;
  const message = error instanceof Error ? error.message : String(error);
  res.status(500).json({ error: message });
});

app.listen(PORT, "127.0.0.1", () => {
  console.log(`\nAGENT TAMIL studio API → http://127.0.0.1:${PORT}`);
  console.log(`  projects: ${path.relative(ROOT, DATA_DIR)}/studio.db`);
  if (seeded.seeded) console.log("  demo project seeded");
  const queue = renderQueueState();
  console.log(`  render queue: ${queue.active ? "active" : "idle"}`);
  console.log("");
});

// Exported for scripts that want to boot the same services.
export { app };
