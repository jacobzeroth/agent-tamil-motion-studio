# AGENT TAMIL — Motion Studio

A local-first, voice-over-driven Tamil motion graphics platform. Built with Remotion, FFmpeg, faster-whisper, SQLite, React/TypeScript, and Vite.

## Overview

**AGENT TAMIL** is a production tool for creating educational Tamil motion graphics videos. The workflow:

1. **Upload voice-over** (or write a script) — WAV, MP3, M4A, or video files
2. **Normalize + waveform** — FFmpeg converts to canonical 48 kHz mono WAV
3. **Whisper transcript** — Tamil word-level timestamps become subtitle cues
4. **Semantic storyboard** — Deterministic planner segments narration into scenes; optional LLM polish for on-screen copy
5. **Edit & preview** — Scene inspector, timeline scrubber, real-time Remotion Player
6. **Background render queue** — H.264 + AAC MP4 export, one at a time, live progress
7. **Library** — All finished outputs across projects, with inline video preview

Everything is local. No cloud dependencies unless you add an LLM API key.

## Features

| Capability | Status |
|------------|--------|
| Tamil + English code-switching | ✅ |
| Frame-accurate Remotion animation | ✅ |
| 16:9 (1920×1080), 9:16 (1080×1920), 1:1 (1080×1080) | ✅ |
| 30 fps primary (24/25/60 configurable) | ✅ |
| Whisper transcription (small default) | ✅ |
| Tamil subtitle cues (max 2 lines, SRT export) | ✅ |
| Karaoke word highlighting (spoken word glows in accent) | ✅ |
| Dense storyboard — one idea per shot (~3–5s scenes) | ✅ |
| Keyword spotlight / big-number / steps shot templates | ✅ |
| Absolute scene windows from real VO | ✅ |
| Deterministic scene planner (local) | ✅ |
| Optional LLM copy (OpenAI, Anthropic, Gemini, Ollama) | ✅ |
| Scene locking across re-plans | ✅ |
| SQLite project storage + file persistence | ✅ |
| Background render queue with progress | ✅ |
| Production dark studio UI | ✅ |

## Quick Start

```bash
# Clone and install
git clone <this-repo> agent-tamil
cd agent-tamil
npm install

# Download fonts (Inter, Noto Sans Tamil, JetBrains Mono)
python scripts/fetch_fonts.py

# Build demo voice-over (Edge TTS, ta-IN-ValluvarNeural)
npm run demo:audio

# Start dev servers (API at :4317, Vite at :5173)
npm run dev
```

Open http://localhost:5173 → **Open demo project** → explore the 61-second "What is an AI Agent?" explainer (10 scenes, 38 subtitle cues).

## Project Structure

```
agent-tamil/
├── content/
│   ├── demo-storyboard.json    # Curated demo scenes
│   ├── demo-vo.json            # Demo VO timings + cues
│   └── reference/              # Strategy reference (not for publication)
├── public/
│   ├── fonts/                  # Vendored .woff2 (gitignored, fetch_fonts.py)
│   └── projects/               # Served audio (static)
├── out/                        # Rendered MP4s (gitignored)
├── projects/                   # Project working dirs (gitignored)
│   └── <slug>/
│       ├── audio/voiceover.wav
│       ├── transcript/transcript.json
│       ├── storyboard/scenes.json
│       └── renders/*.mp4
├── data/studio.db              # SQLite (gitignored)
├── server/
│   ├── index.ts                # Express API (uploads, analyze, storyboard, timeline, render, settings)
│   ├── store.ts                # SQLite CRUD + demo seed
│   ├── ffmpeg.ts               # Canonical WAV, probe, faststart
│   ├── waveform.ts             # Peak extraction
│   ├── transcribe.ts           # faster-whisper wrapper
│   ├── planner.ts              # Deterministic scene planner
│   ├── render.ts               # Remotion render queue
│   ├── llm.ts                  # Multi-provider completion
│   └── config.ts               # Paths, dirs, JSON helpers
├── src/
│   ├── remotion/
│   │   ├── index.ts            # Remotion bundle entry
│   │   ├── Video.tsx           # Composition + Player component
│   │   ├── Root.tsx            # Font loading + audio
│   │   ├── theme.ts            # Design tokens
│   │   ├── components/         # Stage, Subtitles, SceneCanvas
│   │   ├── scenes/             # 11 scene templates (Title, Concept, Loop, etc.)
│   │   └── lib/                # Type-fitting, anim helpers
│   ├── studio/
│   │   ├── App.tsx             # Layout, nav, routes
│   │   ├── components/         # UI primitives, WaveformStrip, SceneInspector
│   │   ├── pages/              # Dashboard, Projects, Workspace, Library, Queue, Settings, NewProject
│   │   └── lib/                # API client, formatters, hooks
│   ├── shared/
│   │   ├── types.ts            # Core types (SceneRecord, Timeline, etc.)
│   │   ├── timeline.ts         # Build timeline from scenes
│   │   └── api.ts              # Shared API interfaces
│   ├── main.tsx                # React entry
│   └── styles.css              # Tailwind + custom styles
├── scripts/
│   ├── seed-demo.ts            # Seed demo project
│   ├── render-cli.ts           # CLI render (project + aspect)
│   ├── qa-stills.ts            # Frame QA without full MP4
│   ├── build_demo_vo.py        # Edge TTS phrase-by-phrase
│   └── transcribe.py           # faster-whisper CLI
└── package.json
```

## Demo Video

The demo is a **61.36s Tamil explainer: "What is an AI Agent?"** with:

- **10 scenes**: Title → Definition → Loop → Compare → Workflow → Demo → Tools → Mechanics → Summary → Outro
- **38 subtitle cues** (max 2 lines, Tamil-safe margins)
- **Absolute timeline** derived from the original Edge TTS recording (ta-IN-ValluvarNeural)
- **Two renders**: Landscape (1920×1080) and Portrait (1080×1920), both H.264 + AAC, 30 fps

```bash
# Re-render demo (API must be running)
npm run render:demo        # 16:9
npx tsx scripts/render-cli.ts --aspect=9:16  # 9:16
```

Verify output with ffprobe (paths in `node_modules/ffprobe-static`):

```bash
ffprobe -v error -show_entries stream=width,height,r_frame_rate,codec_name -of json out/<file>.mp4
```

Expected: 1920×1080 / 1080×1920, 30 fps, AAC 48 kHz stereo, ~61.37s duration.

## Studio UI Pages

| Route | Purpose |
|-------|---------|
| `/` | Dashboard — overview, recent projects, runtime health |
| `/projects` | Project list — search, filter, delete (demo protected) |
| `/projects/new` | Create project — title, topic, aspect, language, script |
| `/projects/:id` | Workspace — Player, waveform, timeline, scene inspector, media/transcript/renders tabs |
| `/library` | All rendered MP4s across projects — filter by aspect, inline preview |
| `/queue` | Background jobs — render + analyze, live progress |
| `/settings` | Whisper model, render concurrency, default aspect, LLM provider |

## Design Tokens & Colour Schemes

Default (Emerald Studio) palette:

| Token | Value |
|-------|-------|
| bg | `#101413` |
| panel | `#171D1A` |
| surface | `#202824` |
| line | `#303A34` |
| accent | `#10B981` |
| accent-2 | `#34D399` |
| ink | `#F5F5F5` |
| muted | `#A1A1AA` |
| Fonts | Inter + Noto Sans Tamil + JetBrains Mono |

Every project can carry its own **colour scheme** (`colorScheme` in SQLite, timeline, and renders):

- **Presets** (New Project step 04, or Workspace → Project tab): Emerald Studio, Royal Violet, Azure Blue, Sunset Amber, Rose Pop, Lagoon Teal
- **Custom accent**: colour well + hex input — accent-2 and tints are derived automatically
- **Advanced**: individual wells for accent, accent-2, bg, panel, surface, border, text, muted, with a live mini preview
- Changing it updates the Player preview immediately; merges are partial-safe via the API (`PATCH /api/projects/:id` with `{ colorScheme }`, `null` resets to default)
- Existing MP4s are never recoloured — only new renders use the new palette

## v1 Limits (Known)

| Area | Limitation |
|------|------------|
| Audio | Single voice-over track only; no music bed, no multi-track mixing |
| Subtitles | Burned-in only; two-line max; no style editor |
| Scenes | 11 templates; custom scenes require code |
| LLM | Copy only; timing is always local/deterministic |
| Render queue | Single-threaded (one project at a time) |
| Aspect switch | Rebuilds timeline; existing MP4s unchanged |
| Export | MP4 only; no ProRes, no image sequence |
| Whisper | `tiny` model is unusable for Tamil; use `small` or larger |

## Configuration

`.env` (optional, all have defaults):

```env
# LLM (optional)
LLM_PROVIDER=auto
OPENAI_API_KEY=
OPENAI_MODEL=gpt-4o-mini
ANTHROPIC_API_KEY=
ANTHROPIC_MODEL=claude-3-5-sonnet-latest
GEMINI_API_KEY=
GEMINI_MODEL=gemini-1.5-flash
OLLAMA_HOST=
OLLAMA_MODEL=llama3.1

# Whisper
WHISPER_MODEL=small

# Server
PORT=4317
```

Restart the API after changing `.env`.

## Scripts Reference

| Command | Description |
|---------|-------------|
| `npm run dev` | Start API + Vite (concurrently) |
| `npm run dev:api` | API only (tsx watch) |
| `npm run dev:web` | Vite only |
| `npm run build` | Typecheck + Vite build to `dist/` |
| `npm run seed` | Seed demo project into SQLite |
| `npm run demo:audio` | Synthesize demo VO with Edge TTS |
| `npm run render:demo` | Render demo via queue (16:9) |
| `npx tsx scripts/render-cli.ts --aspect=9:16` | Render demo (9:16) |
| `npx tsx scripts/qa-stills.ts demo 4.6,8.2,13.2 16:9` | Frame QA stills |
| `npm run remotion` | Open Remotion Studio (dev preview) |

## Production Build

```bash
npm run build
# dist/ contains the SPA; the Express server serves it at / when dist/index.html exists
NODE_ENV=production node server/index.ts  # or your process manager
```

The API serves the built studio at `/` so it runs as a single process on port 4317.

## License

Internal tooling. Not for redistribution.