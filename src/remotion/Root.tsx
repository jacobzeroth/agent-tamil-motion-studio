import React from "react";
import type { CalculateMetadataFunction } from "remotion";
import { Composition } from "remotion";
import type { VideoProps } from "./Video";
import { AgentTamilVideo } from "./Video";
import { demoForAspect } from "../shared/demo";

const calculateVideoMetadata: CalculateMetadataFunction<VideoProps> = ({ props }) => {
  const timeline = props.timeline;
  return {
    durationInFrames: Math.max(1, timeline.durationInFrames),
    fps: timeline.fps,
    width: timeline.width,
    height: timeline.height,
  };
};

const landscape = demoForAspect("16:9");
const portrait = demoForAspect("9:16");
const square = demoForAspect("1:1");

export function RemotionRoot() {
  return (
    <>
      <Composition
        id="AgentTamilLandscape"
        component={AgentTamilVideo}
        durationInFrames={landscape.durationInFrames}
        fps={30}
        width={1920}
        height={1080}
        defaultProps={{ timeline: landscape, subtitles: true }}
        calculateMetadata={calculateVideoMetadata}
      />
      <Composition
        id="AgentTamilPortrait"
        component={AgentTamilVideo}
        durationInFrames={portrait.durationInFrames}
        fps={30}
        width={1080}
        height={1920}
        defaultProps={{ timeline: portrait, subtitles: true }}
        calculateMetadata={calculateVideoMetadata}
      />
      <Composition
        id="AgentTamilSquare"
        component={AgentTamilVideo}
        durationInFrames={square.durationInFrames}
        fps={30}
        width={1080}
        height={1080}
        defaultProps={{ timeline: square, subtitles: true }}
        calculateMetadata={calculateVideoMetadata}
      />
    </>
  );
}
