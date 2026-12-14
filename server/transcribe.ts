import { execFileSync, spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { ROOT, projectDir } from "./config";
import type { TranscriptSegment, TranscriptWord } from "../src/shared/types";

export interface WhisperWord {
  text: string;
  start: number;
  end: number;
  confidence?: number | null;
}

export interface WhisperSegment {
  id: number;
  text: string;
  start: number;
  end: number;
  words: WhisperWord[];
}

export interface WhisperResult {
  engine: string;
  model: string;
  language: string;
  language_probability: number | null;
  duration: number;
  segments: WhisperSegment[];
  elapsed_seconds?: number;
}

export interface TranscribeOptions {
  model?: string;
  language?: string;
  onProgress?: (progress: number, message: string) => void;
  timeoutMs?: number;
}

export interface TranscribeOutcome {
  result: WhisperResult;
  segments: TranscriptSegment[];
  words: TranscriptWord[];
  durationMs: number;
}

function pythonBin(): string {
  return process.env.PYTHON || "python";
}

export function whisperInstalled(): boolean {
  try {
    execFileSync(pythonBin(), ["-c", "import faster_whisper"], {
      stdio: "ignore",
      timeout: 20_000,
    });
    return true;
  } catch {
    return false;
  }
}

/**
 * Run the Python Whisper bridge against a canonical WAV.
 *
 * faster-whisper streams segments from a generator, so the script reports
 * progress on stderr. The transcript JSON is read from disk afterwards.
 */
export async function transcribeAudio(
  slug: string,
  audioFile: string,
  options: TranscribeOptions = {},
): Promise<TranscribeOutcome> {
  const script = path.join(ROOT, "scripts", "transcribe.py");
  if (!fs.existsSync(script)) throw new Error(`Transcription script missing: ${script}`);
  if (!fs.existsSync(audioFile)) throw new Error(`Audio file missing: ${audioFile}`);

  const outputFile = path.join(projectDir(slug), "transcript", "whisper.json");
  fs.mkdirSync(path.dirname(outputFile), { recursive: true });

  const model = options.model || process.env.WHISPER_MODEL || "small";
  const args = [
    script,
    "--input",
    audioFile,
    "--output",
    outputFile,
    "--model",
    model,
    "--language",
    options.language || "ta",
  ];

  options.onProgress?.(3, `Loading Whisper ${model}`);

  const timeoutMs = options.timeoutMs ?? 45 * 60 * 1000;
  const logLines: string[] = [];

  await new Promise<void>((resolve, reject) => {
    const child = spawn(pythonBin(), args, {
      cwd: ROOT,
      windowsHide: true,
      env: {
        ...process.env,
        PYTHONIOENCODING: "utf-8",
        PYTHONUTF8: "1",
        // HF's Xet transfer can stall at 0 bytes on some networks (seen with
        // the medium model download). Classic HTTP download is slower to
        // start but reliable, and is a no-op once the model is cached.
        HF_HUB_DISABLE_XET: "1",
      },
    });

    let settled = false;
    const finish = (error?: Error) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      clearInterval(watchdog);
      if (error) reject(error);
      else resolve();
    };

    const timer = setTimeout(() => {
      child.kill();
      finish(new Error(`Whisper timed out after ${Math.round(timeoutMs / 60000)} minutes`));
    }, timeoutMs);

    // Stall watchdog: model downloads emit no progress lines (tqdm is silent
    // on a pipe), so without this the job looks frozen at 4% for minutes.
    const startedAt = Date.now();
    let lastMappedProgress = 3;
    let lastProgressAt = Date.now();
    const watchdog = setInterval(() => {
      const silentSec = Math.round((Date.now() - lastProgressAt) / 1000);
      if (silentSec < 45) return;
      const elapsedSec = Math.round((Date.now() - startedAt) / 1000);
      options.onProgress?.(
        lastMappedProgress,
        lastMappedProgress < 8
          ? `Loading Whisper ${model} — first run downloads the model (${elapsedSec}s, still downloading…)`
          : `Transcribing audio — no update for ${silentSec}s (elapsed ${elapsedSec}s)`,
      );
    }, 10000);

    const handleLine = (line: string) => {
      const trimmed = line.trim();
      if (!trimmed) return;
      const progress = /^PROGRESS\s+([\d.]+)/.exec(trimmed);
      if (progress) {
        const pct = Number(progress[1]);
        // 3..70 is the transcription slice of an analyze job.
        lastMappedProgress = 3 + (Math.max(0, Math.min(100, pct)) / 100) * 67;
        lastProgressAt = Date.now();
        options.onProgress?.(
          lastMappedProgress,
          pct < 10 ? `Loading Whisper ${model}` : `Transcribing audio — ${Math.round(pct)}%`,
        );
        return;
      }
      logLines.push(trimmed);
      if (logLines.length > 60) logLines.shift();
      // Surface meaningful state changes without flooding the job message.
      if (/^Loading|^Model loaded/.test(trimmed) && !trimmed.startsWith("PROGRESS")) {
        options.onProgress?.(8, trimmed.replace(/^Loading.*?model.*$/i, `Loading Whisper ${model}`));
      }
    };

    let stderrBuffer = "";
    child.stderr.on("data", (chunk: Buffer) => {
      stderrBuffer += chunk.toString("utf8");
      const lines = stderrBuffer.split(/\r?\n/);
      stderrBuffer = lines.pop() ?? "";
      lines.forEach(handleLine);
    });

    let stdoutBuffer = "";
    child.stdout.on("data", (chunk: Buffer) => {
      stdoutBuffer += chunk.toString("utf8");
      const lines = stdoutBuffer.split(/\r?\n/);
      stdoutBuffer = lines.pop() ?? "";
      lines.forEach(handleLine);
    });

    child.on("error", (error) => {
      finish(
        new Error(
          `Could not start Python (${pythonBin()}). Install Python 3.10+ and faster-whisper. ${error.message}`,
        ),
      );
    });

    child.on("close", (code) => {
      if (stderrBuffer.trim()) handleLine(stderrBuffer);
      if (stdoutBuffer.trim()) handleLine(stdoutBuffer);
      if (code !== 0) {
        const detail = logLines.slice(-12).join("\n") || `Python exited with code ${code}`;
        finish(new Error(`Whisper failed:\n${detail}`));
        return;
      }
      finish();
    });
  });

  if (!fs.existsSync(outputFile)) {
    throw new Error("Whisper finished but produced no transcript file.");
  }
  const raw = JSON.parse(fs.readFileSync(outputFile, "utf8")) as WhisperResult;
  if (!Array.isArray(raw.segments)) {
    throw new Error("Whisper transcript is missing segments.");
  }

  const segments: TranscriptSegment[] = raw.segments
    .map((segment) => ({
      text: segment.text.trim(),
      start: segment.start,
      end: segment.end,
      words: (segment.words ?? [])
        .filter((word) => word.text.trim().length > 0)
        .map((word) => ({
          text: word.text.trim(),
          start: word.start,
          end: word.end,
          confidence: word.confidence ?? undefined,
        })),
    }))
    .filter((segment) => segment.text.length > 0);

  const words = segments.flatMap((segment) => segment.words);
  const lastEnd = segments.length ? segments[segments.length - 1].end : 0;
  const durationMs = Math.round(Math.max(raw.duration, lastEnd) * 1000);

  return { result: raw, segments, words, durationMs };
}
