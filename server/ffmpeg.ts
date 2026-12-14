import { execFile, execFileSync } from "node:child_process";
import path from "node:path";
import ffprobeStatic from "ffprobe-static";
import { ROOT } from "./config";

let ffmpegPath: string | null = null;
let ffprobePath: string | null = null;

function probePath(candidate: string, args: string[]): boolean {
  try {
    execFileSync(candidate, args, { stdio: "ignore", timeout: 15_000 });
    return true;
  } catch {
    return false;
  }
}

export function getFfmpeg(): string {
  if (ffmpegPath) return ffmpegPath;
  const candidates: string[] = [];
  if (process.env.FFMPEG_PATH) candidates.push(process.env.FFMPEG_PATH);
  candidates.push("ffmpeg");
  try {
    const python = process.env.PYTHON || "python";
    const out = execFileSync(
      python,
      ["-c", "import imageio_ffmpeg; print(imageio_ffmpeg.get_ffmpeg_exe())"],
      { encoding: "utf8", timeout: 30_000 },
    ).trim();
    if (out) candidates.push(out);
  } catch {
    // Python may not be installed; system ffmpeg is still attempted first.
  }
  for (const candidate of candidates) {
    if (probePath(candidate, ["-version"])) {
      ffmpegPath = candidate;
      return candidate;
    }
  }
  throw new Error(
    "FFmpeg was not found. Install ffmpeg, set FFMPEG_PATH, or make sure Python + imageio-ffmpeg are available.",
  );
}

export function getFfprobe(): string {
  if (ffprobePath) return ffprobePath;
  const candidates: string[] = [];
  if (process.env.FFPROBE_PATH) candidates.push(process.env.FFPROBE_PATH);
  if (ffprobeStatic?.path) candidates.push(ffprobeStatic.path);
  candidates.push("ffprobe");
  for (const candidate of candidates) {
    if (probePath(candidate, ["-version"])) {
      ffprobePath = candidate;
      return candidate;
    }
  }
  throw new Error("ffprobe was not found. Install ffmpeg/ffprobe or set FFPROBE_PATH.");
}

export function ffmpegAvailable(): boolean {
  try {
    getFfmpeg();
    return true;
  } catch {
    return false;
  }
}

export function ffprobeAvailable(): boolean {
  try {
    getFfprobe();
    return true;
  } catch {
    return false;
  }
}

export interface MediaInfo {
  durationMs: number;
  width: number | null;
  height: number | null;
  fps: number | null;
  hasAudio: boolean;
  hasVideo: boolean;
  audioCodec: string | null;
  videoCodec: string | null;
}

interface ProbeStream {
  codec_type?: string;
  codec_name?: string;
  width?: number;
  height?: number;
  r_frame_rate?: string;
  avg_frame_rate?: string;
}

interface ProbeOutput {
  streams?: ProbeStream[];
  format?: { duration?: string };
}

function parseFps(value: string | undefined): number | null {
  if (!value) return null;
  const [a, b] = value.split("/").map(Number);
  if (!a || !b) return null;
  const fps = a / b;
  return Number.isFinite(fps) && fps > 0 ? Math.round(fps * 1000) / 1000 : null;
}

export function probe(file: string): Promise<MediaInfo> {
  const ffprobe = getFfprobe();
  return new Promise((resolve, reject) => {
    execFile(
      ffprobe,
      [
        "-v", "error",
        "-print_format", "json",
        "-show_format",
        "-show_streams",
        file,
      ],
      { maxBuffer: 8 * 1024 * 1024, timeout: 60_000 },
      (error, stdout, stderr) => {
        if (error) {
          reject(new Error(`ffprobe failed: ${stderr || error.message}`));
          return;
        }
        try {
          const parsed = JSON.parse(stdout) as ProbeOutput;
          const streams = parsed.streams ?? [];
          const video = streams.find((s) => s.codec_type === "video");
          const audio = streams.find((s) => s.codec_type === "audio");
          const duration = Number(parsed.format?.duration ?? 0);
          resolve({
            durationMs: Math.round(duration * 1000),
            width: video?.width ?? null,
            height: video?.height ?? null,
            fps: parseFps(video?.avg_frame_rate ?? video?.r_frame_rate),
            hasAudio: Boolean(audio),
            hasVideo: Boolean(video),
            audioCodec: audio?.codec_name ?? null,
            videoCodec: video?.codec_name ?? null,
          });
        } catch (parseError) {
          reject(new Error(`Could not parse ffprobe output: ${String(parseError)}`));
        }
      },
    );
  });
}

export function runFfmpeg(args: string[], timeout = 30 * 60 * 1000): Promise<string> {
  const ffmpeg = getFfmpeg();
  return new Promise((resolve, reject) => {
    execFile(
      ffmpeg,
      ["-hide_banner", "-loglevel", "error", "-y", ...args],
      { maxBuffer: 16 * 1024 * 1024, timeout },
      (error, _stdout, stderr) => {
        if (error) {
          reject(new Error(`ffmpeg failed: ${stderr || error.message}`));
          return;
        }
        resolve(stderr);
      },
    );
  });
}

/** Convert any accepted upload into the canonical 48 kHz mono 16-bit WAV. */
export async function toCanonicalWav(input: string, output: string): Promise<void> {
  await runFfmpeg([
    "-i", input,
    "-vn",
    "-ac", "1",
    "-ar", "48000",
    "-sample_fmt", "s16",
    output,
  ]);
}

/** Stream-copy remux so the MP4 has a fast-start index for web playback. */
export async function faststart(input: string, output: string): Promise<void> {
  await runFfmpeg(["-i", input, "-c", "copy", "-movflags", "+faststart", output]);
}

export function relativeToRoot(file: string): string {
  return path.relative(ROOT, file).replace(/\\/g, "/");
}
