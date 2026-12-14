import storyboard from "../../content/demo-storyboard.json";
import timings from "../../content/demo-vo.json";
import type {
  Aspect,
  Preset,
  ProjectRecord,
  SceneRecord,
  SceneType,
  SubtitleCue,
  Timeline,
  TranscriptWord,
} from "./types";
import { buildTimeline } from "./timeline";

interface StoryScene {
  slug: string;
  type: string;
  section: string;
  preset: string;
  background: string;
  narration: string;
  content: Record<string, unknown>;
}

const data = storyboard as unknown as {
  project: Record<string, unknown>;
  scenes: StoryScene[];
};

const timing = timings as unknown as {
  duration: number;
  voice: string;
  scenes: {
    slug: string;
    start: number;
    end: number;
    duration: number;
    voStart: number;
    voOffset: number;
    audioDuration: number;
    cues: SubtitleCue[];
  }[];
};

const demoProject: ProjectRecord = {
  id: "demo",
  slug: "demo",
  title: String(data.project.title),
  topic: String(data.project.topic),
  description: String(data.project.description),
  language: "ta",
  aspect: "16:9",
  width: 1920,
  height: 1080,
  fps: 30,
  status: "storyboard",
  voiceover: "projects/demo/audio/voiceover.wav",
  voDurationMs: Math.round(timing.duration * 1000),
  leadMs: 850,
  tailMs: 1600,
  subtitles: true,
  transcript: timing.scenes.flatMap((scene) =>
    scene.cues.flatMap((cue) =>
      cue.words.map((word) => ({
        text: word.text,
        start: scene.start + word.start,
        end: scene.start + word.end,
      })),
    ),
  ) as TranscriptWord[],
  waveform: [],
  createdAt: "2026-12-10T09:00:00.000Z",
  updatedAt: "2026-12-10T09:00:00.000Z",
};

const demoScenes: SceneRecord[] = data.scenes.map((scene, index) => {
  const t = timing.scenes.find((item) => item.slug === scene.slug)!;
  return {
    id: `demo-${scene.slug}`,
    projectId: "demo",
    index,
    slug: scene.slug,
    type: scene.type as SceneType,
    section: scene.section,
    preset: scene.preset as Preset,
    background: scene.background,
    narration: scene.narration,
    content: scene.content,
    // demo-vo.json cue times are already relative to the visual scene start.
    cues: t.cues,
    startMs: Math.round(t.start * 1000),
    endMs: Math.round(t.end * 1000),
    audioSegment: `projects/demo/audio/segments/b${String(index + 1).padStart(2, "0")}.wav`,
    audioDurationMs: Math.round(t.audioDuration * 1000),
    gapAfterMs: 520,
    locked: false,
  };
});

export const DEMO_TIMELINE: Timeline = buildTimeline(demoProject, demoScenes);

export function demoForAspect(aspect: Aspect): Timeline {
  if (aspect === "9:16") {
    return { ...DEMO_TIMELINE, width: 1080, height: 1920, aspect };
  }
  if (aspect === "1:1") {
    return { ...DEMO_TIMELINE, width: 1080, height: 1080, aspect };
  }
  return DEMO_TIMELINE;
}
