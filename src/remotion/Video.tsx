import React, { useEffect, useState } from "react";
import {
  AbsoluteFill,
  Audio,
  Sequence,
  continueRender,
  delayRender,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import type { Timeline, TimelineScene } from "../shared/types";
import { COLORS, applyColorScheme } from "./theme";
import { Stage } from "./components/Stage";
import { Subtitles } from "./components/Subtitles";
import { SceneTitle } from "./scenes/SceneTitle";
import { SceneDefinition } from "./scenes/SceneDefinition";
import { SceneLoop } from "./scenes/SceneLoop";
import { SceneCompare } from "./scenes/SceneCompare";
import { SceneWorkflow } from "./scenes/SceneWorkflow";
import { SceneDemo } from "./scenes/SceneDemo";
import { SceneTools } from "./scenes/SceneTools";
import { SceneMechanics } from "./scenes/SceneMechanics";
import { SceneSummary } from "./scenes/SceneSummary";
import { SceneOutro } from "./scenes/SceneOutro";
import { SceneConcept } from "./scenes/SceneConcept";
import { SceneKeyword } from "./scenes/SceneKeyword";
import { SceneStat } from "./scenes/SceneStat";
import { SceneSteps } from "./scenes/SceneSteps";
import { loadVideoFonts } from "./fonts";

export interface VideoProps {
  timeline: Timeline;
  subtitles?: boolean;
  [key: string]: unknown;
}

function SceneRenderer({ scene }: { scene: TimelineScene }) {
  switch (scene.type) {
    case "title":
      return <SceneTitle scene={scene} />;
    case "definition":
      return <SceneDefinition scene={scene} />;
    case "loop":
      return <SceneLoop scene={scene} />;
    case "compare":
      return <SceneCompare scene={scene} />;
    case "workflow":
      return <SceneWorkflow scene={scene} />;
    case "demo":
      return <SceneDemo scene={scene} />;
    case "tools":
      return <SceneTools scene={scene} />;
    case "mechanics":
      return <SceneMechanics scene={scene} />;
    case "summary":
      return <SceneSummary scene={scene} />;
    case "outro":
      return <SceneOutro scene={scene} />;
    case "concept":
      return <SceneConcept scene={scene} />;
    case "keyword":
      return <SceneKeyword scene={scene} />;
    case "stat":
      return <SceneStat scene={scene} />;
    case "steps":
      return <SceneSteps scene={scene} />;
    default:
      return <SceneTitle scene={scene} />;
  }
}

function FontGate({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [handle] = useState(() => delayRender("Loading Tamil/Latin font set"));

  useEffect(() => {
    let cancelled = false;
    const timeout = new Promise((resolve) => setTimeout(resolve, 8000));
    Promise.race([loadVideoFonts(), timeout])
      .then(() => {
        if (cancelled) return;
        setReady(true);
        continueRender(handle);
      })
      .catch(() => {
        if (cancelled) return;
        setReady(true);
        continueRender(handle);
      });
    return () => {
      cancelled = true;
    };
  }, [handle]);

  if (!ready) {
    return <AbsoluteFill style={{ background: COLORS.bg }} />;
  }
  return <>{children}</>;
}

export function AgentTamilVideo({ timeline, subtitles = true }: VideoProps) {
  applyColorScheme(timeline.colorScheme);
  const { fps } = useVideoConfig();
  const frame = useCurrentFrame();
  const audioSrc = timeline.audioSrc ? staticFile(timeline.audioSrc.replace(/^\/+/, "")) : "";

  return (
    <FontGate>
      <AbsoluteFill style={{ background: COLORS.bg }}>
        <Stage timeline={timeline} />
        {timeline.scenes.map((scene) => {
          const from = Math.round(scene.startSec * fps);
          const durationInFrames = Math.max(1, Math.round(scene.durationSec * fps));
          if (frame < from || frame >= from + durationInFrames) return null;
          return (
            <Sequence
              key={scene.id}
              from={from}
              durationInFrames={durationInFrames}
              name={`${scene.index + 1}. ${scene.slug}`}
            >
              <SceneRenderer scene={scene} />
            </Sequence>
          );
        })}
        <Subtitles cues={timeline.cues} enabled={subtitles} />
        {audioSrc ? <Audio src={audioSrc} volume={1} /> : null}
      </AbsoluteFill>
    </FontGate>
  );
}
