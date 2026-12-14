import type {
  Aspect,
  ProjectRecord,
  RenderJob,
  SceneRecord,
  Timeline,
} from "../../shared/types";
import type {
  CreateProjectInput,
  Health,
  JobWithProject,
  LibraryRender,
  ProjectDetail,
  ProjectSummary,
  ProviderId,
  ProviderStatus,
  RenderRecord,
  StoryboardResult,
  StudioSettings,
} from "../../shared/api";

declare global {
  interface Window {
    __API_BASE__?: string;
  }
}

/**
 * API origin. Empty (same-origin) normally; the single-file HTML build opened
 * via file:// talks to the local API server on :4317. Override anytime with
 * `window.__API_BASE__` before the bundle loads.
 */
export function apiBase(): string {
  if (typeof window !== "undefined") {
    if (window.__API_BASE__) return window.__API_BASE__.replace(/\/+$/, "");
    if (window.location.protocol === "file:") return "http://127.0.0.1:4317";
  }
  return "";
}

export function apiUrl(path: string): string {
  return `${apiBase()}${path.startsWith("/") ? path : `/${path}`}`;
}

export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(apiUrl(path), init);
  } catch (error) {
    throw new ApiError(
      0,
      error instanceof Error
        ? `Cannot reach the studio API. Is \`npm run dev:api\` running? (${error.message})`
        : "Cannot reach the studio API.",
    );
  }

  const text = await response.text();
  let payload: unknown = null;
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = text;
    }
  }

  if (!response.ok) {
    const record = payload as { error?: string } | null;
    const message =
      (record && typeof record === "object" && record.error) ||
      (typeof payload === "string" && payload.slice(0, 300)) ||
      `${response.status} ${response.statusText}`;
    throw new ApiError(response.status, message);
  }
  return payload as T;
}

function json(body: unknown): RequestInit {
  return {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  };
}

export const api = {
  health: () => request<Health>("/api/health"),

  listProjects: () => request<ProjectSummary[]>("/api/projects"),

  getProject: (id: string) => request<ProjectDetail>(`/api/projects/${encodeURIComponent(id)}`),

  createProject: (input: CreateProjectInput) =>
    request<ProjectDetail>("/api/projects", json(input)),

  patchProject: (id: string, patch: Partial<ProjectRecord>) =>
    request<ProjectDetail>(`/api/projects/${encodeURIComponent(id)}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(patch),
    }),

  deleteProject: (id: string) =>
    request<{ ok: boolean }>(`/api/projects/${encodeURIComponent(id)}`, {
      method: "DELETE",
    }),

  uploadAudio: (id: string, file: File) => {
    const form = new FormData();
    form.append("file", file);
    return request<ProjectDetail & {
      media?: { durationMs: number; width: number | null; height: number | null; sourceHasVideo: boolean };
    }>(`/api/projects/${encodeURIComponent(id)}/audio`, {
      method: "POST",
      body: form,
    });
  },

  analyze: (id: string, model: string) =>
    request<RenderJob>(
      `/api/projects/${encodeURIComponent(id)}/analyze`,
      json({ model }),
    ),

  storyboard: (id: string, useLlm: boolean) =>
    request<StoryboardResult & { warnings: string[] }>(
      `/api/projects/${encodeURIComponent(id)}/storyboard`,
      json({ useLlm }),
    ),

  timeline: (id: string, aspect: Aspect) =>
    request<Timeline & { compositionId: string }>(
      `/api/projects/${encodeURIComponent(id)}/timeline?aspect=${encodeURIComponent(aspect)}`,
    ),

  waveform: (id: string) =>
    request<{ durationMs: number; peaks: number[]; sampleRate: number }>(
      `/api/projects/${encodeURIComponent(id)}/waveform`,
    ),

  transcript: (id: string) =>
    request<{ language: string; duration: number; words: unknown[]; segments: unknown[] }>(
      `/api/projects/${encodeURIComponent(id)}/transcript`,
    ),

  patchScene: (sceneId: string, patch: Record<string, unknown>) =>
    request<SceneRecord>(`/api/scenes/${encodeURIComponent(sceneId)}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(patch),
    }),

  jobs: (limit = 60) => request<JobWithProject[]>(`/api/jobs?limit=${limit}`),

  job: (id: string) => request<RenderJob>(`/api/jobs/${encodeURIComponent(id)}`),

  allRenders: () => request<LibraryRender[]>("/api/renders"),

  queue: () => request<{ active: boolean; queued: number }>("/api/queue"),

  render: (id: string, aspect: Aspect) =>
    request<RenderJob>(`/api/projects/${encodeURIComponent(id)}/render`, json({ aspect })),

  renders: (id: string) =>
    request<RenderRecord[]>(`/api/projects/${encodeURIComponent(id)}/renders`),

  settings: () => request<StudioSettings>("/api/settings"),

  patchSettings: (patch: Partial<StudioSettings>) =>
    request<StudioSettings>("/api/settings", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(patch),
    }),

  providers: () =>
    request<{ providers: ProviderStatus[]; activeProvider: string }>("/api/providers"),

  srtUrl: (id: string) => apiUrl(`/api/projects/${encodeURIComponent(id)}/srt`),

  renderUrl: (render: Pick<RenderRecord, "path">) =>
    apiUrl(`/files/${render.path.replace(/^out\//, "")}`),
};

export type {
  Health,
  JobWithProject,
  LibraryRender,
  ProjectDetail,
  ProjectSummary,
  ProviderId,
  ProviderStatus,
  RenderRecord,
  StudioSettings,
};
