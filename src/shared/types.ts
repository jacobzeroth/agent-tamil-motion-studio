export type Language = "ta" | "en" | "ta-en";
export type Aspect = "16:9" | "9:16" | "1:1";

/** Per-project color scheme. All values are hex strings. */
export interface ColorScheme {
  /** Primary brand color — buttons, accents, progress, key highlights */
  accent: string;
  /** Lighter variant of accent — hover states, secondary highlights */
  accent2: string;
  /** Soft background with accent tint — badges, subtle fills */
  accentSoft: string;
  /** Border/divider with accent tint — focus rings, active borders */
  accentLine: string;
  /** Main background — stage, app shell */
  bg: string;
  /** Elevated panels — cards, sidebars, modals */
  panel: string;
  /** Surface — inputs, wells, raised elements */
  surface: string;
  /** Dividers, borders, subtle lines */
  line: string;
  /** Primary text — headings, body */
  ink: string;
  /** Secondary text — labels, metadata, muted content */
  muted: string;
}

/**
 * Per-project motion direction, filled in when a project is created (and
 * editable later). The planner reads it to choose pacing, shot types, and
 * which words get spotlighted — so every video gets its own visual grammar
 * instead of one template.
 */
export interface MotionBrief {
  /** explainer | tutorial | comparison | story | review | promo | custom text */
  videoType?: string;
  /** balanced | kinetic | diagram | minimal | cinematic */
  style?: string;
  /** calm (~5s shots) | balanced (~3–4s) | fast (~2s) */
  pace?: "calm" | "balanced" | "fast";
  /** cards | split | flow | quote | define — overrides automatic classification */
  variant?: "cards" | "split" | "flow" | "quote" | "define";
  /** Comma-separated words that must get keyword spotlight shots. */
  highlightWords?: string;
  /** Free-form direction notes for the planner/editor. */
  notes?: string;
}

export const DEFAULT_COLOR_SCHEME: ColorScheme = {
  accent: "#10B981",
  accent2: "#34D399",
  accentSoft: "rgba(16,185,129,0.12)",
  accentLine: "rgba(16,185,129,0.42)",
  bg: "#101413",
  panel: "#171D1A",
  surface: "#202824",
  line: "#303A34",
  ink: "#F5F5F5",
  muted: "#A1A1AA",
};

export const SCENE_TYPES = [
  "title",
  "definition",
  "loop",
  "compare",
  "workflow",
  "demo",
  "tools",
  "mechanics",
  "summary",
  "outro",
  "concept",
  "keyword",
  "stat",
  "steps",
] as const;

export type SceneType = (typeof SCENE_TYPES)[number];

export type Preset =
  | "fadeIn"
  | "slideUp"
  | "scaleReveal"
  | "blurReveal"
  | "typewriter"
  | "maskReveal"
  | "drawLine"
  | "nodeActivation"
  | "stagger"
  | "splitScreen"
  | "cameraPush"
  | "cameraPull"
  | "kenBurns"
  | "zoomIn"
  | "zoomOut"
  | "panLeft"
  | "panRight"
  | "panUp"
  | "panDown"
  | "dollyZoom";

export const PRESETS: Preset[] = [
  "fadeIn",
  "slideUp",
  "scaleReveal",
  "blurReveal",
  "typewriter",
  "maskReveal",
  "drawLine",
  "nodeActivation",
  "stagger",
  "splitScreen",
  "cameraPush",
  "cameraPull",
  "kenBurns",
  "zoomIn",
  "zoomOut",
  "panLeft",
  "panRight",
  "panUp",
  "panDown",
  "dollyZoom",
];

export interface CueWord {
  text: string;
  start: number;
  end: number;
}

/** Cue times are seconds, local to the narration segment of a scene. */
export interface SubtitleCue {
  text: string;
  start: number;
  end: number;
  lines: string[];
  words: CueWord[];
}

export interface FormulaItem {
  label: string;
  tamil?: string;
  detail?: string;
}

export interface StepItem {
  label: string;
  tamil?: string;
  detail?: string;
}

export interface ChatMock {
  user: string;
  assistant: string[];
  footer?: string;
}

export interface ComparisonSide {
  label: string;
  tamil: string;
  query?: string;
  reply?: string[];
  goal?: string;
  steps?: string[];
  footer?: string;
}

export interface BrowserRow {
  airline: string;
  price: string;
  time: string;
  tag?: string;
}

export interface BrowserMock {
  query: string;
  rows: BrowserRow[];
}

export interface ApprovalMock {
  title: string;
  detail: string;
  price?: string;
  action?: string;
  note?: string;
}

export interface ToolItem {
  key: "browser" | "code" | "files" | "inbox";
  label: string;
  tamil: string;
  detail?: string;
}

export interface PillarItem {
  label: string;
  tamil: string;
  detail: string;
}

/**
 * Scene copy is intentionally a flexible, validated document. The renderer
 * supplies polished defaults for every field, so a new storyboard can never
 * produce a blank frame.
 */
/** Ken Burns / zoom/pan settings for image-based scenes. */
export interface ImageKenBurns {
  /** Image URL (local /public, /projects, or external https). */
  imageUrl?: string;
  /** Ken Burns: start scale (1.0 = fit). */
  scaleStart?: number;
  /** Ken Burns: end scale. */
  scaleEnd?: number;
  /** Ken Burns: start X offset (0-1, relative to image). */
  xStart?: number;
  /** Ken Burns: end X offset. */
  xEnd?: number;
  /** Ken Burns: start Y offset. */
  yStart?: number;
  /** Ken Burns: end Y offset. */
  yEnd?: number;
  /** Ken Burns duration override (seconds). */
  duration?: number;
  /** Focal point for zoom (0-1 each). */
  focalX?: number;
  focalY?: number;
  /** Blur background when image doesn't fill frame. */
  blurBackground?: boolean;
  /** Overlay opacity (0-1). */
  overlayOpacity?: number;
  /** Overlay color. */
  overlayColor?: string;
}

/** Image source for real photos. */
export interface ImageSource {
  /** Primary image URL. */
  url: string;
  /** Attribution text. */
  attribution?: string;
  /** Alt text for accessibility. */
  alt?: string;
  /** Ken Burns settings. */
  kenBurns?: ImageKenBurns;
  /** Fallback color if image fails. */
  fallbackColor?: string;
}

/** Gallery of images for a scene. */
export interface ImageGallery {
  images: ImageSource[];
  /** Transition between images. */
  transition?: "crossfade" | "slide" | "zoom" | "cut";
  /** Auto-advance interval (seconds). */
  interval?: number;
}

export interface SceneContent {
  eyebrow?: string;
  title?: string;
  accent?: string;
  accentPrefix?: string;
  subline?: string;
  badge?: string;
  kicker?: string;
  stamp?: string;
  chat?: ChatMock;
  formula?: FormulaItem[] | string;
  nodes?: { label: string; tamil?: string; detail?: string }[];
  screen?: string[];
  points?: { label: string; tamil?: string; detail?: string }[];
  /** Concept layout variant chosen from the narration's meaning. */
  variant?: "cards" | "split" | "flow" | "quote" | "define";
  /** Keyword scene: the term being explained. */
  term?: string;
  /** Keyword scene: one-line meaning of the term. */
  gloss?: string;
  /** Keyword scene: short supporting phrases. */
  examples?: string[];
  /** Stat scene: comparison bars. */
  bars?: { label: string; value: number; display?: string }[];
  left?: ComparisonSide;
  right?: ComparisonSide;
  verdict?: string;
  goal?: string;
  steps?: StepItem[];
  browser?: BrowserMock;
  approval?: ApprovalMock;
  result?: { label: string; code: string; detail?: string };
  tools?: ToolItem[];
  note?: string;
  big?: string[];
  notes?: string[];
  pillars?: PillarItem[];
  brand?: string;
  tagline?: string;
  next?: string;
  chips?: string[];
  /** Real image support for photo/video backgrounds. */
  image?: ImageSource;
  /** Gallery of images for carousel/sequence. */
  gallery?: ImageGallery;
  /** Ken Burns / zoom/pan animation settings. */
  kenBurns?: ImageKenBurns;
  /** MotionBrief from project (copied to scene for renderer). */
  motionBrief?: MotionBrief;
  [key: string]: unknown;
}

export interface ProjectRecord {
  id: string;
  slug: string;
  title: string;
  topic: string;
  description: string;
  language: Language;
  aspect: Aspect;
  width: number;
  height: number;
  fps: number;
  status: "draft" | "analyzed" | "storyboard" | "rendering" | "rendered" | "error";
  script?: string;
  voiceover: string | null;
  voDurationMs: number;
  leadMs: number;
  tailMs: number;
  subtitles: boolean;
  transcript: TranscriptWord[];
  transcriptSegments?: TranscriptSegment[];
  waveform: number[];
  /** Optional per-project color scheme. Falls back to DEFAULT_COLOR_SCHEME. */
  colorScheme?: ColorScheme;
  /** Motion direction brief for this project (see MotionBrief). */
  motionBrief?: MotionBrief;
  createdAt: string;
  updatedAt: string;
}

export interface SceneRecord {
  id: string;
  projectId: string;
  index: number;
  slug: string;
  type: SceneType;
  section: string;
  preset: Preset;
  background: string;
  narration: string;
  content: SceneContent;
  /** Audio-local cue timings (seconds from start of this scene's narration). */
  cues: SubtitleCue[];
  /** Absolute scene window in the source recording, when known. */
  startMs?: number | null;
  endMs?: number | null;
  audioSegment: string | null;
  audioDurationMs: number;
  gapAfterMs: number;
  locked: boolean;
}

export interface TimelineScene extends SceneRecord {
  startSec: number;
  endSec: number;
  durationSec: number;
  /** Seconds from scene start to the beginning of its narration. */
  voOffsetSec: number;
  /** Cues re-based to the visual scene start. */
  cues: SubtitleCue[];
}

export interface TimelineCue extends SubtitleCue {
  id: string;
  sceneId: string;
  sceneIndex: number;
  globalStart: number;
  globalEnd: number;
}

export interface Timeline {
  fps: number;
  width: number;
  height: number;
  durationSec: number;
  durationInFrames: number;
  audioSrc: string;
  projectId: string;
  title: string;
  brand: string;
  aspect: Aspect;
  /** Resolved color scheme for this render (project scheme or default). */
  colorScheme: ColorScheme;
  scenes: TimelineScene[];
  cues: TimelineCue[];
}

export interface RenderJob {
  id: string;
  projectId: string;
  kind: "render" | "transcribe" | "analyze";
  status: "queued" | "running" | "done" | "error" | "cancelled";
  progress: number;
  message: string;
  output: string | null;
  error: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface TranscriptWord {
  text: string;
  start: number;
  end: number;
  confidence?: number;
}

export interface TranscriptSegment {
  text: string;
  start: number;
  end: number;
  words: TranscriptWord[];
}

export interface ProjectDetail {
  project: ProjectRecord;
  scenes: SceneRecord[];
  jobs: RenderJob[];
  renders: { id: string; path: string; aspect: string; createdAt: string }[];
}
