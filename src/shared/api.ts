import type { Aspect, ColorScheme, Language, MotionBrief, ProjectRecord, RenderJob, SceneRecord, SceneType } from "./types";

export type ProviderId = "auto" | "openai" | "anthropic" | "gemini" | "ollama" | "mock";

export interface ProjectSummary {
  id: string;
  slug: string;
  title: string;
  topic: string;
  status: ProjectRecord["status"];
  aspect: Aspect;
  language: Language;
  durationMs: number;
  sceneCount: number;
  renderCount: number;
  updatedAt: string;
  hasAudio: boolean;
  colorScheme?: ColorScheme;
}

export interface ProjectDetail {
  project: ProjectRecord;
  scenes: SceneRecord[];
  jobs: RenderJob[];
  renders: RenderRecord[];
}

export interface RenderRecord {
  id: string;
  projectId: string;
  path: string;
  aspect: string;
  width: number;
  height: number;
  fps: number;
  durationMs: number;
  sizeBytes: number;
  createdAt: string;
}

export interface LibraryRender extends RenderRecord {
  projectTitle: string;
  projectSlug: string;
  aspectSetting: Aspect;
}

export interface JobWithProject extends RenderJob {
  projectTitle?: string;
}

export interface CreateProjectInput {
  title: string;
  topic: string;
  description?: string;
  language?: Language;
  aspect?: Aspect;
  fps?: number;
  script?: string;
  colorScheme?: ColorScheme;
  motionBrief?: MotionBrief;
}

export interface StudioSettings {
  whisperModel: string;
  renderConcurrency: number;
  defaultAspect: Aspect;
  llmProvider: ProviderId;
}

export interface ProviderStatus {
  id: Exclude<ProviderId, "auto">;
  label: string;
  configured: boolean;
}

export interface Health {
  ok: boolean;
  version: string;
  node: string;
  ffmpeg: boolean;
  ffprobe: boolean;
  whisper: boolean;
  database: boolean;
  providers: ProviderStatus[];
  activeProvider: ProviderId;
}

export interface StoryboardResult {
  project: ProjectRecord;
  scenes: SceneRecord[];
  planner: string;
}

export interface ScenePatch {
  narration?: string;
  preset?: string;
  type?: SceneType;
  content?: Record<string, unknown>;
  cues?: { text: string; start: number; end: number; lines: string[]; words?: { text: string; start: number; end: number }[] }[];
  locked?: boolean;
}

export interface AnalyzeResult {
  transcript: { text: string; start: number; end: number; words: { text: string; start: number; end: number; confidence?: number }[] }[];
  language: string;
  duration: number;
}
