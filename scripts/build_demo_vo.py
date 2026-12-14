"""Build the Tamil scratch voice-over for the demo project.

The track is synthesized phrase-by-phrase. That gives us exact cue timings,
which the motion system uses to sync subtitles and diagram beats. For a real
creator recording, the same schema is produced by Whisper sentence/word
alignment (see scripts/transcribe.py and the studio's Analyze step).

Outputs:
  projects/demo/audio/voiceover.wav
  projects/demo/audio/segments/b01.wav ...
  public/projects/demo/audio/voiceover.wav
  content/demo-vo.json
"""
from __future__ import annotations

import asyncio
import json
import re
import shutil
import subprocess
import sys
import tempfile
import wave
from array import array
from pathlib import Path

import edge_tts
import imageio_ffmpeg

ROOT = Path(__file__).resolve().parents[1]
CONTENT = ROOT / "content" / "demo-storyboard.json"
PROJECT_DIR = ROOT / "projects" / "demo"
PUBLIC_DIR = ROOT / "public" / "projects" / "demo"
SEGMENT_DIR = PROJECT_DIR / "audio" / "segments"
TMP = Path(tempfile.gettempdir()) / "agent-tamil-tts"
FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()

sys.stdout.reconfigure(encoding="utf-8", errors="replace")

LEAD = 0.85
SCENE_GAP = 0.52
CUE_GAP = 0.14
TAIL = 1.60
SAMPLE_RATE = 48000
RATE = "-5%"
VOICE = "ta-IN-ValluvarNeural"
SILENCE_THRESHOLD = 380  # ~ -38 dBFS, keeps breaths, removes dead air
PAD_SAMPLES = int(0.035 * SAMPLE_RATE)


def ffmpeg_to_wav(src: Path, dst: Path) -> None:
    subprocess.run(
        [
            FFMPEG, "-hide_banner", "-loglevel", "error", "-y",
            "-i", str(src), "-ac", "1", "-ar", str(SAMPLE_RATE),
            "-sample_fmt", "s16", str(dst),
        ],
        check=True,
    )


def read_pcm(path: Path) -> array:
    with wave.open(str(path), "rb") as w:
        if w.getnchannels() != 1 or w.getsampwidth() != 2:
            raise SystemExit(f"unexpected wav format: {path}")
        pcm = array("h")
        pcm.frombytes(w.readframes(w.getnframes()))
    return pcm


def trim(pcm: array) -> array:
    if not pcm:
        return pcm
    first = 0
    last = len(pcm) - 1
    while first < len(pcm) and abs(pcm[first]) < SILENCE_THRESHOLD:
        first += 1
    while last > first and abs(pcm[last]) < SILENCE_THRESHOLD:
        last -= 1
    if first >= last:
        return pcm
    start = max(0, first - PAD_SAMPLES)
    end = min(len(pcm), last + PAD_SAMPLES)
    return pcm[start:end]


def pcm_seconds(pcm: array) -> float:
    return len(pcm) / SAMPLE_RATE


def silence(seconds: float) -> array:
    return array("h", [0] * int(round(seconds * SAMPLE_RATE)))


async def synth_cue(text: str, index: int) -> Path:
    mp3 = TMP / f"cue_{index:03d}.mp3"
    last_error: Exception | None = None
    for attempt in range(3):
        try:
            comm = edge_tts.Communicate(text, VOICE, rate=RATE)
            with open(mp3, "wb") as fh:
                async for chunk in comm.stream():
                    if chunk["type"] == "audio":
                        fh.write(chunk["data"])
            if mp3.stat().st_size > 0:
                return mp3
            raise RuntimeError("empty audio")
        except Exception as exc:
            last_error = exc
            await asyncio.sleep(1.2 * (attempt + 1))
    raise SystemExit(f"Edge TTS failed: {last_error}")


def split_lines(text: str, max_chars: int = 40) -> list[str]:
    words = text.split()
    if len(text) <= max_chars or len(words) < 2:
        return [text]
    best, best_score = [text], 10**9
    for i in range(1, len(words)):
        a = " ".join(words[:i])
        b = " ".join(words[i:])
        score = abs(len(a) - len(b)) + (120 if max(len(a), len(b)) > max_chars else 0)
        if score < best_score:
            best_score, best = score, [a, b]
    return best


def tokens_for(text: str) -> list[str]:
    raw = text.split()
    return [re.sub(r"^[“\"'(]+|[”\"'),.!?;:—]+$", "", t) or t for t in raw]


def main() -> None:
    story = json.loads(CONTENT.read_text(encoding="utf-8"))
    scenes = story["scenes"]
    TMP.mkdir(parents=True, exist_ok=True)
    SEGMENT_DIR.mkdir(parents=True, exist_ok=True)
    (PUBLIC_DIR / "audio").mkdir(parents=True, exist_ok=True)
    shutil.copy2(CONTENT, PROJECT_DIR / "project.json")

    cue_counter = 0
    scene_data: list[dict] = []
    for i, scene in enumerate(scenes):
        cue_texts: list[str] = scene.get("voCues") or [scene["narration"]]
        print(f"[{i + 1:02d}/{len(scenes)}] {scene['slug']} · {len(cue_texts)} cues")
        scene_pcm = array("h")
        cues = []
        for cue_text in cue_texts:
            mp3 = asyncio.run(synth_cue(cue_text, cue_counter))
            cue_counter += 1
            wav_path = TMP / f"cue_{cue_counter:03d}.wav"
            ffmpeg_to_wav(mp3, wav_path)
            pcm = trim(read_pcm(wav_path))
            cue_start = pcm_seconds(scene_pcm)
            scene_pcm.extend(pcm)
            cue_end = pcm_seconds(scene_pcm)
            cue_duration = cue_end - cue_start
            words = []
            toks = tokens_for(cue_text)
            if toks:
                slot = cue_duration / len(toks)
                for wi, tok in enumerate(toks):
                    words.append({
                        "text": tok,
                        "start": round(cue_start + wi * slot, 4),
                        "end": round(cue_start + (wi + 1) * slot - min(0.02, slot * 0.1), 4),
                    })
            cues.append({
                "text": cue_text,
                "start": round(cue_start, 4),
                "end": round(cue_end, 4),
                "lines": split_lines(cue_text),
                "words": words,
            })
            print(f"    · {cue_duration:5.2f}s  {cue_text[:52]}")
            scene_pcm.extend(silence(CUE_GAP))
        # remove the trailing inter-cue gap
        scene_pcm = scene_pcm[: len(scene_pcm) - int(CUE_GAP * SAMPLE_RATE)] if cues else scene_pcm

        duration = pcm_seconds(scene_pcm)
        segment_path = SEGMENT_DIR / f"b{i + 1:02d}.wav"
        with wave.open(str(segment_path), "wb") as w:
            w.setnchannels(1)
            w.setsampwidth(2)
            w.setframerate(SAMPLE_RATE)
            w.writeframes(scene_pcm.tobytes())
        scene_data.append({
            "index": i,
            "slug": scene["slug"],
            "audio": str(segment_path.relative_to(ROOT)).replace("\\", "/"),
            "duration": duration,
            "pcm": scene_pcm,
            "cues": cues,
        })

    # Absolute VO positions.
    cursor = LEAD
    for item in scene_data:
        item["voStart"] = cursor
        item["voEnd"] = cursor + item["duration"]
        cursor = item["voEnd"] + SCENE_GAP
    total = cursor - SCENE_GAP + TAIL

    # Visual cuts sit halfway between narration blocks.
    cuts = [0.0]
    for i in range(1, len(scene_data)):
        cuts.append((scene_data[i - 1]["voEnd"] + scene_data[i]["voStart"]) / 2)
    cuts.append(total)

    full_path = PROJECT_DIR / "audio" / "voiceover.wav"
    with wave.open(str(full_path), "wb") as out:
        out.setnchannels(1)
        out.setsampwidth(2)
        out.setframerate(SAMPLE_RATE)
        out.writeframes(silence(LEAD).tobytes())
        for i, item in enumerate(scene_data):
            out.writeframes(item["pcm"].tobytes())
            if i < len(scene_data) - 1:
                out.writeframes(silence(SCENE_GAP).tobytes())
        out.writeframes(silence(TAIL).tobytes())
    shutil.copy2(full_path, PUBLIC_DIR / "audio" / "voiceover.wav")

    scenes_out = []
    for item in scene_data:
        start = cuts[item["index"]]
        end = cuts[item["index"] + 1]
        offset = item["voStart"] - start
        cues_out = []
        for cue in item["cues"]:
            cues_out.append({
                "text": cue["text"],
                "start": round(offset + cue["start"], 4),
                "end": round(offset + cue["end"], 4),
                "lines": cue["lines"],
                "words": [
                    {
                        "text": w["text"],
                        "start": round(offset + w["start"], 4),
                        "end": round(offset + w["end"], 4),
                    }
                    for w in cue["words"]
                ],
            })
        scenes_out.append({
            "slug": item["slug"],
            "start": round(start, 4),
            "end": round(end, 4),
            "duration": round(end - start, 4),
            "voStart": round(item["voStart"], 4),
            "voOffset": round(offset, 4),
            "audioDuration": round(item["duration"], 4),
            "cues": cues_out,
        })

    result = {
        "voice": VOICE,
        "lead": LEAD,
        "sceneGap": SCENE_GAP,
        "cueGap": CUE_GAP,
        "tail": TAIL,
        "duration": round(total, 4),
        "audio": "projects/demo/audio/voiceover.wav",
        "scenes": scenes_out,
    }
    (ROOT / "content" / "demo-vo.json").write_text(
        json.dumps(result, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    print(f"\nVoice-over: {total:.2f}s · {full_path}")
    print("Timeline:   content/demo-vo.json")


if __name__ == "__main__":
    main()
