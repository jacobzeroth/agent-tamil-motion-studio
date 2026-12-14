import React, { useEffect, useMemo, useState } from "react";
import type { PlayerRef } from "@remotion/player";
import { AudioLines, Lock } from "lucide-react";
import type { Timeline } from "../../shared/types";
import { formatTimecode } from "../lib/format";
import { SectionLabel, cx } from "./ui";

function samplePeaks(peaks: number[], target: number): number[] {
  if (peaks.length <= target) return peaks;
  const output: number[] = [];
  const size = peaks.length / target;
  for (let index = 0; index < target; index += 1) {
    const start = Math.floor(index * size);
    const end = Math.max(start + 1, Math.floor((index + 1) * size));
    let max = 0;
    for (let cursor = start; cursor < end; cursor += 1) {
      max = Math.max(max, peaks[cursor] ?? 0);
    }
    output.push(max);
  }
  return output;
}

export function WaveformStrip({
  timeline,
  peaks,
  selectedSceneId,
  playerRef,
  onSelectScene,
}: {
  timeline: Timeline;
  peaks: number[];
  selectedSceneId: string | null;
  playerRef: React.RefObject<PlayerRef>;
  onSelectScene: (sceneId: string, seek: boolean) => void;
}) {
  const [frame, setFrame] = useState(0);
  const [hoverRatio, setHoverRatio] = useState<number | null>(null);

  useEffect(() => {
    const timer = window.setInterval(() => {
      try {
        setFrame(playerRef.current?.getCurrentFrame() ?? 0);
      } catch {
        setFrame(0);
      }
    }, 120);
    return () => window.clearInterval(timer);
  }, [playerRef]);

  const bars = useMemo(() => samplePeaks(peaks, 320), [peaks]);
  const seconds = Math.min(timeline.durationSec, frame / timeline.fps);
  const progress = timeline.durationSec > 0 ? seconds / timeline.durationSec : 0;

  const seekAtClientX = (clientX: number, element: HTMLElement) => {
    const rect = element.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    playerRef.current?.seekTo(Math.round(ratio * timeline.durationInFrames));
    setFrame(Math.round(ratio * timeline.durationInFrames));
  };

  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <AudioLines size={13} className="text-muted" />
          <SectionLabel>Timeline</SectionLabel>
          <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-faint">
            {timeline.scenes.length} scenes · {timeline.cues.length} cues
          </span>
        </div>
        <div className="font-mono text-[10px] tabular-nums text-muted">
          <span className="text-ink">{formatTimecode(seconds)}</span>
          <span className="text-faint"> / {formatTimecode(timeline.durationSec)}</span>
        </div>
      </div>

      <div
        className="relative h-[86px] cursor-crosshair overflow-hidden rounded-lg border border-line bg-[#0d1210] select-none"
        onClick={(event) => seekAtClientX(event.clientX, event.currentTarget)}
        onMouseMove={(event) => {
          const rect = event.currentTarget.getBoundingClientRect();
          setHoverRatio(Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width)));
        }}
        onMouseLeave={() => setHoverRatio(null)}
        role="slider"
        aria-label="Timeline scrubber"
        aria-valuemin={0}
        aria-valuemax={timeline.durationInFrames}
        aria-valuenow={frame}
        tabIndex={0}
        onKeyDown={(event) => {
          if (event.key === "ArrowRight") playerRef.current?.seekTo(Math.min(timeline.durationInFrames - 1, frame + 1));
          if (event.key === "ArrowLeft") playerRef.current?.seekTo(Math.max(0, frame - 1));
        }}
      >
        {bars.length ? (
          <div className="absolute inset-x-0 bottom-[13px] top-2 flex items-center gap-px px-0.5 opacity-80">
            {bars.map((peak, index) => (
              <span
                key={index}
                className="min-w-0 flex-1 rounded-[1px] bg-[#4b5a52]"
                style={{ height: `${Math.max(3, Math.min(100, peak * 100))}%` }}
              />
            ))}
          </div>
        ) : (
          <div className="absolute inset-x-0 top-1/2 border-t border-dashed border-line/70" />
        )}

        {/* Scene windows */}
        <div className="absolute inset-0">
          {timeline.scenes.map((scene) => {
            const left = (scene.startSec / timeline.durationSec) * 100;
            const width = (scene.durationSec / timeline.durationSec) * 100;
            const active = scene.id === selectedSceneId;
            return (
              <button
                key={scene.id}
                type="button"
                title={`${scene.index + 1}. ${scene.slug} — ${formatTimecode(scene.startSec)}`}
                onClick={(event) => {
                  event.stopPropagation();
                  onSelectScene(scene.id, true);
                }}
                className={cx(
                  "absolute bottom-0 top-0 border-x border-transparent text-left transition",
                  active ? "bg-accent/10" : "hover:bg-white/[0.045]",
                )}
                style={{ left: `${left}%`, width: `${Math.max(width, 0.3)}%` }}
              >
                <span
                  className={cx(
                    "absolute left-1 top-1 font-mono text-[8px] tracking-[0.05em]",
                    active ? "text-accent" : "text-faint",
                  )}
                >
                  {String(scene.index + 1).padStart(2, "0")}
                </span>
                {scene.locked ? (
                  <Lock size={8} className="absolute right-1 top-1 text-accent/70" />
                ) : null}
                {width > 8 ? (
                  <span
                    className={cx(
                      "absolute bottom-[16px] left-1.5 truncate font-mono text-[8px] uppercase tracking-[0.08em]",
                      active ? "text-accent-2" : "text-faint",
                    )}
                    style={{ maxWidth: "calc(100% - 12px)" }}
                  >
                    {scene.type}
                  </span>
                ) : null}
                <span
                  className={cx(
                    "absolute bottom-0 top-0 w-px",
                    active ? "bg-accent/45" : "bg-line/60",
                  )}
                  style={{ left: 0 }}
                />
              </button>
            );
          })}
        </div>

        {/* Cue ticks */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[10px] border-t border-line/50 bg-black/20">
          {timeline.cues.map((cue) => (
            <span
              key={cue.id}
              className="absolute top-1 h-1 w-[1px] bg-muted/50"
              style={{ left: `${(cue.globalStart / timeline.durationSec) * 100}%` }}
            />
          ))}
        </div>

        {/* Playhead */}
        <div
          className="pointer-events-none absolute bottom-0 top-0 z-10 w-px bg-accent"
          style={{ left: `${Math.min(100, progress * 100)}%` }}
        >
          <span className="absolute -left-[3px] top-0 h-[6px] w-[7px] rounded-b-sm bg-accent" />
        </div>
        {hoverRatio !== null ? (
          <div
            className="pointer-events-none absolute bottom-0 top-0 w-px bg-white/25"
            style={{ left: `${hoverRatio * 100}%` }}
          />
        ) : null}
      </div>
    </div>
  );
}
