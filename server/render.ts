import fs from "node:fs";
import path from "node:path";
import { bundle } from "@remotion/bundler";
import { renderMedia, selectComposition } from "@remotion/renderer";
import type { Aspect, ProjectRecord, RenderJob, SceneRecord } from "../src/shared/types";
import { buildTimeline, getCompositionId } from "../src/shared/timeline";
import type { RenderRecord } from "../src/shared/api";
import {
  OUT_DIR,
  PROJECTS_DIR,
  PUBLIC_PROJECTS_DIR,
  ROOT,
  ensureDirs,
  projectDir,
} from "./config";
import { faststart, probe } from "./ffmpeg";
import {
  addRender,
  createJob,
  getJob,
  getProject,
  getSettings,
  listScenes,
  saveProject,
  updateJob,
} from "./store";

const ASPECT_DIMS: Record<Aspect, { width: number; height: number }> = {
  "16:9": { width: 1920, height: 1080 },
  "9:16": { width: 1080, height: 1920 },
  "1:1": { width: 1080, height: 1080 },
};

interface QueueItem {
  jobId: string;
  projectId: string;
  aspect: Aspect;
}

const queue: QueueItem[] = [];
let active = false;
let serveUrlPromise: Promise<string> | null = null;

export function renderQueueState(): { active: boolean; queued: number } {
  return { active, queued: queue.length };
}

function ensurePublicAudio(project: ProjectRecord): void {
  if (!project.voiceover) return;
  const privateFile = path.join(PROJECTS_DIR, project.slug, "audio", "voiceover.wav");
  const publicFile = path.join(PUBLIC_PROJECTS_DIR, project.slug, "audio", "voiceover.wav");
  if (!fs.existsSync(privateFile)) {
    if (!fs.existsSync(publicFile)) {
      throw new Error("Project audio is missing. Upload the voice-over again.");
    }
    return;
  }
  if (!fs.existsSync(publicFile) || fs.statSync(publicFile).size !== fs.statSync(privateFile).size) {
    fs.mkdirSync(path.dirname(publicFile), { recursive: true });
    fs.copyFileSync(privateFile, publicFile);
  }
}

function getServeUrl(): Promise<string> {
  if (!serveUrlPromise) {
    serveUrlPromise = bundle({
      entryPoint: path.join(ROOT, "src", "remotion", "index.ts"),
      publicDir: path.join(ROOT, "public"),
      onProgress: (progress) => {
        // Bundling rarely takes long; keep it out of job progress noise.
        if (progress === 100) return;
      },
    }).catch((error) => {
      serveUrlPromise = null;
      throw error;
    });
  }
  return serveUrlPromise;
}

async function runRender(item: QueueItem): Promise<void> {
  const { jobId } = item;
  const project = getProject(item.projectId);
  if (!project) throw new Error("Project not found.");

  const scenes = listScenes(project.id);
  if (!scenes.length) throw new Error("Add a storyboard before rendering.");

  const dims = ASPECT_DIMS[item.aspect] ?? ASPECT_DIMS["16:9"];
  const projectForAspect: ProjectRecord = {
    ...project,
    aspect: item.aspect,
    width: dims.width,
    height: dims.height,
  };
  const timeline = buildTimeline(projectForAspect, scenes);
  if (!timeline.durationInFrames || timeline.durationSec <= 0.2) {
    throw new Error("Timeline is empty.");
  }

  ensurePublicAudio(project);
  updateJob(jobId, {
    status: "running",
    progress: 4,
    message: "Preparing renderer",
  });

  const outputName = `${project.slug}-${item.aspect.replace(":", "x")}-${Date.now()}.mp4`;
  const outputPath = path.join(OUT_DIR, outputName);

  try {
    const bundleProgress = (progress: number) => {
      updateJob(jobId, {
        status: "running",
        progress: 4 + progress * 0.06,
        message: "Bundling compositions",
      });
    };
    // Bundle progress events are not consistently available; this only fires
    // when the cached promise is created.
    bundleProgress(0);
    const serveUrl = await getServeUrl();
    const compositionId = getCompositionId(item.aspect);
    const inputProps = {
      timeline,
      subtitles: project.subtitles,
    } as unknown as Record<string, unknown>;

    updateJob(jobId, {
      status: "running",
      progress: 12,
      message: "Resolving composition",
    });

    const composition = await selectComposition({
      serveUrl,
      id: compositionId,
      inputProps,
    });

    updateJob(jobId, {
      status: "running",
      progress: 15,
      message: `Rendering ${composition.width}×${composition.height} @ ${composition.fps}fps`,
    });

    let lastPercent = -1;
    let lastWrite = 0;
    const settings = getSettings();

    await renderMedia({
      serveUrl,
      composition,
      codec: "h264",
      audioCodec: "aac",
      outputLocation: outputPath,
      inputProps,
      overwrite: true,
      concurrency: Math.max(1, Math.min(4, settings.renderConcurrency || 2)),
      logLevel: "error",
      timeoutInMilliseconds: 120_000,
      onProgress: ({ progress, renderedFrames, encodedFrames }) => {
        const percent = Math.round(progress * 100);
        const now = Date.now();
        if (percent >= lastPercent + 2 || now - lastWrite > 2500) {
          lastPercent = percent;
          lastWrite = now;
          updateJob(jobId, {
            status: "running",
            progress: 15 + progress * 80,
            message: `Rendering frames — ${renderedFrames} animated · ${encodedFrames} encoded`,
          });
        }
      },
    });

    updateJob(jobId, {
      status: "running",
      progress: 96,
      message: "Finalising MP4",
    });

    // Stream-copy with faststart so the studio preview can seek immediately.
    const fastPath = outputPath.replace(/\.mp4$/, ".fast.mp4");
    try {
      await faststart(outputPath, fastPath);
      fs.rmSync(outputPath, { force: true });
      fs.renameSync(fastPath, outputPath);
    } catch {
      fs.rmSync(fastPath, { force: true });
    }

    const info = await probe(outputPath);
    const sizeBytes = fs.statSync(outputPath).size;
    const filename = path.basename(outputPath);

    // Keep a copy alongside the project for portability.
    const projectRender = path.join(PROJECTS_DIR, project.slug, "renders", filename);
    fs.mkdirSync(path.dirname(projectRender), { recursive: true });
    fs.copyFileSync(outputPath, projectRender);

    const render: RenderRecord = addRender({
      projectId: project.id,
      path: `out/${filename}`,
      aspect: item.aspect,
      width: info.width ?? composition.width,
      height: info.height ?? composition.height,
      fps: info.fps ?? composition.fps,
      durationMs: info.durationMs,
      sizeBytes,
    });

    saveProject({
      ...getProject(project.id)!,
      status: "rendered",
    });
    updateJob(jobId, {
      status: "done",
      progress: 100,
      message: `${filename} · ${(sizeBytes / (1024 * 1024)).toFixed(1)} MB · ${(info.durationMs / 1000).toFixed(1)}s`,
      output: render.path,
    });
  } catch (error) {
    fs.rmSync(outputPath, { force: true });
    const message = error instanceof Error ? error.message : String(error);
    const current = getProject(project.id);
    if (current) saveProject({ ...current, status: "error" });
    updateJob(jobId, {
      status: "error",
      progress: 0,
      message: "Render failed",
      error: message,
    });
    throw error;
  }
}

async function pump(): Promise<void> {
  if (active) return;
  active = true;
  try {
    while (queue.length) {
      const item = queue.shift()!;
      try {
        await runRender(item);
      } catch {
        // The job already carries the error; keep the queue alive.
      }
    }
  } finally {
    active = false;
  }
}

export function enqueueRender(projectId: string, aspect: Aspect): RenderJob {
  const project = getProject(projectId);
  if (!project) throw new Error("Project not found.");
  if (!listScenes(project.id).length) throw new Error("Add a storyboard before rendering.");

  const existing = queue.find(
    (item) => item.projectId === project.id && item.aspect === aspect,
  );
  if (existing) {
    const job = getJob(existing.jobId);
    if (job) return job;
  }

  const job = createJob(project.id, "render", { aspect }, "Queued for render");
  queue.push({ jobId: job.id, projectId: project.id, aspect });
  saveProject({ ...project, status: "rendering" });
  void pump();
  return job;
}
