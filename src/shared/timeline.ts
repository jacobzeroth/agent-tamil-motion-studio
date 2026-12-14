import type {
  ProjectRecord,
  SceneRecord,
  Timeline,
  TimelineCue,
  TimelineScene,
} from "../shared/types";
import { resolveColorScheme } from "./colors";

const DEFAULT_LEAD_SEC = 0.85;
const DEFAULT_TAIL_SEC = 1.6;
const DEFAULT_GAP_MS = 520;

export interface TimelineOptions {
  leadSec?: number;
  tailSec?: number;
  gapMs?: number;
}

function hasAbsoluteWindow(scene: SceneRecord): scene is SceneRecord & {
  startMs: number;
  endMs: number;
} {
  return (
    typeof scene.startMs === "number" &&
    typeof scene.endMs === "number" &&
    Number.isFinite(scene.startMs) &&
    Number.isFinite(scene.endMs) &&
    scene.endMs > scene.startMs
  );
}

/**
 * Narration is the source of truth.
 *
 * When scenes carry absolute windows (`startMs`/`endMs`) the timeline uses the
 * creator's original recording untouched — this is the path for real
 * voice-overs, where scene cuts were derived from transcript timings.
 *
 * Projects created before analysis, or scenes without windows, fall back to
 * laying out scene audio segments sequentially with a short gap, which is the
 * demo / scratch-track path.
 */
export function buildTimeline(
  project: ProjectRecord,
  scenes: SceneRecord[],
  options: TimelineOptions = {},
): Timeline {
  const ordered = [...scenes].sort((a, b) => a.index - b.index);
  const lead = options.leadSec ?? (project.leadMs > 0 ? project.leadMs / 1000 : DEFAULT_LEAD_SEC);
  const tail = options.tailSec ?? (project.tailMs > 0 ? project.tailMs / 1000 : DEFAULT_TAIL_SEC);
  const fallbackGap = (options.gapMs ?? DEFAULT_GAP_MS) / 1000;
  const absolute = ordered.length > 0 && ordered.every(hasAbsoluteWindow);

  let durationSec: number;
  let timelineScenes: TimelineScene[];

  if (absolute) {
    const lastEnd = Math.max(...ordered.map((scene) => (scene as { endMs: number }).endMs));
    durationSec = Math.max(
      1,
      lastEnd / 1000,
      project.voDurationMs > 0 ? project.voDurationMs / 1000 : 0,
    );
    timelineScenes = ordered.map((scene) => {
      const startSec = (scene.startMs as number) / 1000;
      const endSec = Math.min((scene.endMs as number) / 1000, durationSec);
      return {
        ...scene,
        startSec,
        endSec,
        durationSec: endSec - startSec,
        voOffsetSec: 0,
        cues: scene.cues.map((cue) => ({
          ...cue,
          words: cue.words.map((word) => ({ ...word })),
        })),
      };
    });
    // Fill any trailing time with the last scene so no frame is blank.
    const last = timelineScenes[timelineScenes.length - 1];
    if (last && last.endSec < durationSec - 0.01) {
      last.endSec = durationSec;
      last.durationSec = durationSec - last.startSec;
    }
  } else {
    let cursor = lead;
    const blocks = ordered.map((scene) => {
      const sceneDuration = scene.audioDurationMs > 0 ? scene.audioDurationMs / 1000 : 4;
      const start = cursor;
      cursor += sceneDuration + (scene.gapAfterMs ?? DEFAULT_GAP_MS) / 1000;
      return { start, end: start + sceneDuration };
    });

    const lastGapSec = ordered.length
      ? (ordered[ordered.length - 1].gapAfterMs ?? DEFAULT_GAP_MS) / 1000
      : fallbackGap;
    durationSec = Math.max(1, cursor - lastGapSec + tail);

    const cuts: number[] = [0];
    for (let i = 1; i < blocks.length; i += 1) {
      cuts.push((blocks[i - 1].end + blocks[i].start) / 2);
    }
    cuts.push(durationSec);

    timelineScenes = ordered.map((scene, i) => {
      const startSec = cuts[i];
      const endSec = cuts[i + 1];
      const voOffsetSec = Math.max(0, blocks[i].start - startSec);
      const cues = scene.cues.map((cue) => ({
        ...cue,
        start: cue.start + voOffsetSec,
        end: cue.end + voOffsetSec,
        words: cue.words.map((word) => ({
          ...word,
          start: word.start + voOffsetSec,
          end: word.end + voOffsetSec,
        })),
      }));
      return {
        ...scene,
        startSec,
        endSec,
        durationSec: endSec - startSec,
        voOffsetSec,
        cues,
      };
    });
  }

  const cues: TimelineCue[] = timelineScenes.flatMap((scene, index) =>
    scene.cues.map((cue, cueIndex) => ({
      ...cue,
      id: `${scene.id}-c${cueIndex}`,
      sceneId: scene.id,
      sceneIndex: index,
      globalStart: scene.startSec + cue.start,
      globalEnd: scene.startSec + cue.end,
    })),
  ) as TimelineCue[];

  return {
    fps: project.fps,
    width: project.width,
    height: project.height,
    durationSec,
    durationInFrames: Math.max(1, Math.round(durationSec * project.fps)),
    audioSrc: project.voiceover ? `projects/${project.slug}/audio/voiceover.wav` : "",
    projectId: project.id,
    title: project.title,
    brand: "AGENT TAMIL",
    aspect: project.aspect,
    colorScheme: resolveColorScheme(project.colorScheme),
    scenes: timelineScenes,
    cues,
  };
}

export function getCompositionId(aspect: string): string {
  if (aspect === "9:16") return "AgentTamilPortrait";
  if (aspect === "1:1") return "AgentTamilSquare";
  return "AgentTamilLandscape";
}
