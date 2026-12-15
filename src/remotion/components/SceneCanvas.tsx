import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import type { TimelineScene } from "../../shared/types";
import { COLORS } from "../theme";
import { ImageKenBurns, ImageBackground } from "./ImageKenBurns";

export function SceneCanvas({
  scene,
  children,
  style,
  camera = true,
}: {
  scene: TimelineScene;
  children: React.ReactNode;
  style?: React.CSSProperties;
  camera?: boolean;
}) {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const portrait = height > width;
  const total = Math.max(1, Math.round(scene.durationSec * fps));
  const opacity = Math.min(1, frame / 4, Math.max(0, (total - frame) / 4));
  const cameraScale = camera ? interpolate(frame, [0, total], [1, 1.012]) : 1;
  return (
    <AbsoluteFill
      style={{
        padding: portrait ? "196px 72px 330px" : "148px 96px 150px",
        opacity,
        ...style,
      }}
    >
      <div
        style={{
          width: "100%",
          height: "100%",
          transform: `scale(${cameraScale})`,
          transformOrigin: "center",
          position: "relative",
          display: "flex",
          flexDirection: "column",
          justifyContent: portrait ? "center" : "flex-start",
        }}
      >
        {/* Real image background with Ken Burns / zoom/pan effects */}
        {(scene.content.image || scene.content.gallery) && (
          <ImageBackground
            image={scene.content.image}
            gallery={scene.content.gallery}
            kenBurns={scene.content.kenBurns}
            durationInFrames={Math.max(1, Math.round(scene.durationSec * fps))}
            fps={fps}
            width={width}
            height={height}
          />
        )}
        {children}
      </div>
    </AbsoluteFill>
  );
}

export function SceneBackdrop({
  variant = "grid",
  color = COLORS.accent,
  opacity = 0.08,
}: {
  variant?: "grid" | "spotlight" | "orbit" | "split" | "minimal";
  color?: string;
  opacity?: number;
}) {
  if (variant === "minimal") return null;
  if (variant === "spotlight") {
    return (
      <AbsoluteFill
        style={{
          background: `radial-gradient(700px 500px at 66% 46%, ${color}${Math.round(opacity * 255).toString(16).padStart(2, "0")}, transparent 70%)`,
          pointerEvents: "none",
        }}
      />
    );
  }
  if (variant === "orbit") {
    return (
      <AbsoluteFill style={{ pointerEvents: "none" }}>
        <div
          style={{
            position: "absolute",
            width: 900,
            height: 900,
            borderRadius: "50%",
            border: `1px dashed ${color}22`,
            left: 40,
            top: 60,
          }}
        />
        <div
          style={{
            position: "absolute",
            width: 620,
            height: 620,
            borderRadius: "50%",
            border: `1px solid ${color}14`,
            left: 180,
            top: 200,
          }}
        />
      </AbsoluteFill>
    );
  }
  if (variant === "split") {
    return (
      <AbsoluteFill style={{ pointerEvents: "none" }}>
        <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: "50%", background: "linear-gradient(90deg, rgba(255,255,255,0.014), transparent)" }} />
        <div style={{ position: "absolute", right: 0, top: 0, bottom: 0, width: "50%", background: `linear-gradient(270deg, ${color}08, transparent)` }} />
      </AbsoluteFill>
    );
  }
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <div
        style={{
          position: "absolute",
          left: "6%",
          right: "6%",
          top: "24%",
          bottom: "18%",
          border: `1px solid ${color}0A`,
          borderRadius: 6,
        }}
      />
    </AbsoluteFill>
  );
}
