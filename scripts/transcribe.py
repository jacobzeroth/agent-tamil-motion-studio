"""Transcribe a WAV file with faster-whisper and emit word-level JSON.

Usage:
    python scripts/transcribe.py --input audio.wav --output transcript.json \
        [--model small] [--language ta] [--device auto] [--compute-type auto] [--no-vad]

Progress is written to stderr as lines containing `PROGRESS <0-100>` so the
Node worker can report job progress. The final JSON is written to --output.

The script deliberately depends only on faster-whisper (preferred) or the
openai-whisper package. It is invoked as a subprocess, never imported.
"""

from __future__ import annotations

import argparse
import json
import os
import re
import sys
import time
from typing import Any, Iterable


def log(message: str) -> None:
    print(message, file=sys.stderr, flush=True)


def emit_progress(percent: float) -> None:
    print(f"PROGRESS {max(0.0, min(100.0, percent)):.1f}", file=sys.stderr, flush=True)


def serialise_words(words: Iterable[Any]) -> list[dict[str, Any]]:
    output: list[dict[str, Any]] = []
    for word in words or []:
        text = getattr(word, "word", None)
        if text is None and isinstance(word, dict):
            text = word.get("word") or word.get("text")
        if text is None:
            continue
        text = str(text).strip()
        if not text:
            continue
        output.append(
            {
                "text": text,
                "start": round(float(getattr(word, "start", word.get("start", 0.0) if isinstance(word, dict) else 0.0)), 3),
                "end": round(float(getattr(word, "end", word.get("end", 0.0) if isinstance(word, dict) else 0.0)), 3),
                "confidence": round(float(getattr(word, "probability", 0.0)), 4)
                if getattr(word, "probability", None) is not None
                else None,
            }
        )
    return output


def clean_loop_token(token: str) -> str:
    """Truncate intra-token repetition loops like 'கார்க்கார்க்கார்க்கார்'."""
    previous = None
    current = token
    while previous != current:
        previous = current
        current = re.sub(r"(.{2,5}?)\1{3,}", r"\1", current)
    return current


def clean_repeated_words(words: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Collapse runs of the same word repeated 3+ times (Whisper loops)."""
    cleaned = []
    for word in words:
        text = clean_loop_token(str(word.get("text", "")).strip())
        if not text:
            continue
        entry = dict(word)
        entry["text"] = text
        key = text.strip(" .,;:!?\"'“”()[]").lower()
        run = 0
        for prev in reversed(cleaned):
            prev_key = str(prev.get("text", "")).strip(" .,;:!?\"'“”()[]").lower()
            if prev_key == key and key:
                run += 1
            else:
                break
        if run >= 2:
            # Extend the kept occurrence over the dropped repeats' time span.
            if cleaned:
                cleaned[-1]["end"] = entry.get("end", cleaned[-1].get("end", 0))
            continue
        cleaned.append(entry)
    return cleaned


def run_faster_whisper(args: argparse.Namespace) -> dict[str, Any]:
    from faster_whisper import WhisperModel  # type: ignore

    log(f"Loading faster-whisper model '{args.model}' ({args.device}/{args.compute_type})")
    log("First run downloads the model files if they are not cached yet; this can take a few minutes.")
    emit_progress(2)
    model = WhisperModel(
        args.model,
        device=args.device,
        compute_type=args.compute_type,
        download_root=args.download_root or None,
    )
    log("Model loaded. Transcribing…")
    emit_progress(8)

    transcribe_kwargs: dict[str, Any] = dict(
        language=args.language or None,
        task="transcribe",
        word_timestamps=True,
        vad_filter=not args.no_vad,
        vad_parameters={"min_silence_duration_ms": 500} if not args.no_vad else None,
        beam_size=5,
        # Conditioning on previous text is the main cause of repetition-loop
        # hallucinations in Tamil ("செய்துக்கும் செய்துக்கும் …"). Off = stable.
        condition_on_previous_text=False,
        temperature=0.0,
    )
    try:
        segments_iter, info = model.transcribe(
            args.input, repetition_penalty=1.15, **transcribe_kwargs
        )
    except TypeError:
        segments_iter, info = model.transcribe(args.input, **transcribe_kwargs)

    duration = float(getattr(info, "duration", 0.0) or 0.0)
    language = getattr(info, "language", args.language or "ta")
    segments: list[dict[str, Any]] = []
    last_progress = 8.0

    for index, segment in enumerate(segments_iter):
        raw_words = serialise_words(getattr(segment, "words", []) or [])
        words = clean_repeated_words(raw_words)
        text = " ".join(w["text"] for w in words).strip() or str(
            getattr(segment, "text", "")
        ).strip()
        segments.append(
            {
                "id": index,
                "text": text,
                "start": round(float(segment.start), 3),
                "end": round(float(segment.end), 3),
                "words": words,
            }
        )
        if duration > 0:
            pct = 8 + min(1.0, float(segment.end) / duration) * 86
            if pct - last_progress >= 1.0:
                last_progress = pct
                emit_progress(pct)

    emit_progress(96)
    return {
        "engine": "faster-whisper",
        "model": args.model,
        "language": language,
        "language_probability": round(float(getattr(info, "language_probability", 0.0) or 0.0), 4),
        "duration": duration,
        "segments": segments,
    }


def run_openai_whisper(args: argparse.Namespace) -> dict[str, Any]:
    import whisper  # type: ignore

    log(f"Loading openai-whisper model '{args.model}'")
    emit_progress(2)
    model = whisper.load_model(args.model, download_root=args.download_root or None)
    emit_progress(10)
    result = model.transcribe(
        args.input,
        language=args.language or None,
        word_timestamps=True,
        verbose=False,
        temperature=0.0,
    )
    emit_progress(90)
    segments = []
    for index, segment in enumerate(result.get("segments", [])):
        words = []
        for word in segment.get("words", []) or []:
            text = str(word.get("word", "")).strip()
            if not text:
                continue
            words.append(
                {
                    "text": text,
                    "start": round(float(word.get("start", 0.0)), 3),
                    "end": round(float(word.get("end", 0.0)), 3),
                    "confidence": round(float(word.get("probability", 0.0)), 4),
                }
            )
        segments.append(
            {
                "id": index,
                "text": str(segment.get("text", "")).strip(),
                "start": round(float(segment.get("start", 0.0)), 3),
                "end": round(float(segment.get("end", 0.0)), 3),
                "words": words,
            }
        )
    duration = float(result.get("segments", [{}])[-1].get("end", 0.0)) if segments else 0.0
    return {
        "engine": "openai-whisper",
        "model": args.model,
        "language": result.get("language", args.language or "ta"),
        "language_probability": None,
        "duration": duration,
        "segments": segments,
    }


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--input", required=True)
    parser.add_argument("--output", required=True)
    parser.add_argument("--model", default=os.environ.get("WHISPER_MODEL", "small"))
    parser.add_argument("--language", default="ta")
    parser.add_argument("--device", default=os.environ.get("WHISPER_DEVICE", "auto"))
    parser.add_argument("--compute-type", default=os.environ.get("WHISPER_COMPUTE_TYPE", "auto"))
    parser.add_argument("--download-root", default=os.environ.get("WHISPER_DOWNLOAD_ROOT", ""))
    parser.add_argument("--no-vad", action="store_true")
    parser.add_argument("--engine", choices=["auto", "faster", "openai"], default=os.environ.get("WHISPER_ENGINE", "auto"))
    args = parser.parse_args()

    if not os.path.exists(args.input):
        log(f"Input file not found: {args.input}")
        return 2

    started = time.time()
    result: dict[str, Any] | None = None

    if args.engine in ("auto", "faster"):
        try:
            result = run_faster_whisper(args)
        except ImportError:
            if args.engine == "faster":
                log("faster-whisper is not installed.")
                return 3
            log("faster-whisper not found; trying openai-whisper.")
        except Exception as error:  # noqa: BLE001 - surface the real reason
            if args.engine == "faster":
                log(f"faster-whisper failed: {error}")
                return 4
            log(f"faster-whisper failed ({error}); trying openai-whisper.")

    if result is None:
        try:
            result = run_openai_whisper(args)
        except ImportError:
            log("Neither faster-whisper nor openai-whisper is installed.")
            return 5
        except Exception as error:  # noqa: BLE001
            log(f"Transcription failed: {error}")
            return 6

    result["elapsed_seconds"] = round(time.time() - started, 2)
    os.makedirs(os.path.dirname(os.path.abspath(args.output)), exist_ok=True)
    with open(args.output, "w", encoding="utf-8") as handle:
        json.dump(result, handle, ensure_ascii=False, indent=2)
        handle.write("\n")

    word_count = sum(len(segment.get("words", [])) for segment in result["segments"])
    log(f"Wrote {len(result['segments'])} segments / {word_count} words to {args.output}")
    emit_progress(100)
    return 0


if __name__ == "__main__":
    sys.exit(main())
