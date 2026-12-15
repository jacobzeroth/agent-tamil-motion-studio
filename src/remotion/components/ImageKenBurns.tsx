import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { withAlpha } from "../theme";

/**
 * Ken Burns / Zoom / Pan / Pan effects for real images.
 * Supports: kenBurns, zoomIn, zoomOut, panLeft, panRight, panUp, panDown, dollyZoom
 */
export function ImageKenBurns({
  imageUrl,
  kenBurns,
  durationInFrames,
  fps,
  width,
  height,
  preset = "kenBurns",
  opacity = 1,
}: {
  imageUrl?: string;
  kenBurns?: {
    scaleStart?: number;
    scaleEnd?: number;
    xStart?: number;
    xEnd?: number;
    yStart?: number;
    yEnd?: number;
    duration?: number;
    focalX?: number;
    focalY?: number;
    blurBackground?: boolean;
    overlayOpacity?: number;
    overlayColor?: string;
  };
  durationInFrames: number;
  fps: number;
  width: number;
  height: number;
  preset?: "kenBurns" | "zoomIn" | "zoomOut" | "panLeft" | "panRight" | "panUp" | "panDown" | "dollyZoom";
  opacity?: number;
}) {
  if (!imageUrl) return null;

  const frame = useCurrentFrame();
  const { width: videoWidth, height: videoHeight } = useVideoConfig();
  const progress = Math.min(1, Math.max(0, frame / durationInFrames));
  const durationSec = durationInFrames / fps;

  // Default Ken Burns settings
  const kb = {
    scaleStart: 1.0,
    scaleEnd: 1.15,
    xStart: 0.5,
    xEnd: 0.5,
    yStart: 0.5,
    yEnd: 0.5,
    duration: durationSec,
    focalX: 0.5,
    focalY: 0.5,
    blurBackground: false,
    overlayOpacity: 0,
    overlayColor: "#000000",
    ...kenBurns,
  };

  // Preset-based animation
  let scale = kb.scaleStart + (kb.scaleEnd - kb.scaleStart) * progress;
  let xOffset = 0;
  let yOffset = 0;

  switch (preset) {
    case "kenBurns":
      // Classic Ken Burns: slow zoom + subtle pan
      scale = kb.scaleStart + (kb.scaleEnd - kb.scaleStart) * progress;
      xOffset = (kb.xStart - 0.5) * (1 - scale) * width * 2 + (kb.xEnd - kb.xStart) * (1 - scale) * width * 2 * progress;
      yOffset = (kb.yStart - 0.5) * (1 - scale) * height * 2 + (kb.yEnd - kb.yStart) * (1 - scale) * height * 2 * progress;
      break;

    case "zoomIn":
      scale = 1 + (kb.scaleEnd - 1) * progress;
      break;

    case "zoomOut":
      scale = kb.scaleStart - (kb.scaleStart - 1) * progress;
      break;

    case "panLeft":
      xOffset = -width * 0.3 * progress;
      break;

    case "panRight":
      xOffset = width * 0.3 * progress;
      break;

    case "panUp":
      yOffset = -height * 0.3 * progress;
      break;

    case "panDown":
      yOffset = height * 0.3 * progress;
      break;

    case "dollyZoom":
      // Hitchcock zoom: zoom in while dollying out (or vice versa)
      scale = 1 + 0.5 * Math.sin(progress * Math.PI);
      xOffset = width * 0.1 * Math.sin(progress * Math.PI * 2);
      break;

    default: // kenBurns default
      scale = kb.scaleStart + (kb.scaleEnd - kb.scaleStart) * progress;
      xOffset = (kb.xStart - 0.5) * (1 - scale) * width * 2 + (kb.xEnd - kb.xStart) * (1 - scale) * width * 2 * progress;
      yOffset = (kb.yStart - 0.5) * (1 - scale) * height * 2 + (kb.yEnd - kb.yStart) * (1 - scale) * height * 2 * progress;
  }

  // Background blur for when image doesn't fill frame
  const blurBg = kb.blurBackground ? (
    <AbsoluteFill
      style={{
        backgroundImage: `url(${imageUrl})`,
        backgroundSize: "cover",
        backgroundPosition: "center",
        filter: "blur(60px) brightness(0.3)",
        transform: `scale(${scale + 0.2})`,
        opacity: 0.6,
      }}
    />
  ) : null;

  // Overlay
  const overlay = kb.overlayOpacity > 0 ? (
    <AbsoluteFill
      style={{
        background: kb.overlayColor || "#000000",
        opacity: kb.overlayOpacity,
      }}
    />
  ) : null;

  const focalX = kb.focalX ?? 0.5;
  const focalY = kb.focalY ?? 0.5;

  return (
    <AbsoluteFill style={{ opacity, overflow: "hidden" }}>
      {blurBg}
      <div
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          overflow: "hidden",
        }}
      >
        <img
          src={imageUrl}
          alt=""
          style={{
            width: `${scale * 100}%`,
            height: `${scale * 100}%`,
            maxWidth: "none",
            maxHeight: "none",
            objectFit: "cover",
            transform: `translate(${xOffset}px, ${yOffset}px) scale(${scale})`,
            transformOrigin: `${focalX * 100}% ${focalY * 100}%`,
            willChange: "transform",
          }}
        />
        {overlay}
      </div>
    </AbsoluteFill>
  );
}

export function ImageGalleryRenderer({
  images,
  transition = "crossfade",
  interval = 3,
  durationInFrames,
  fps,
  width,
  height,
}: {
  images: { url: string; kenBurns?: any; attribution?: string; alt?: string }[];
  transition?: "crossfade" | "slide" | "zoom" | "cut";
  interval?: number;
  durationInFrames: number;
  fps: number;
  width: number;
  height: number;
}) {
  if (!images.length) return null;

  const frame = useCurrentFrame();
  const total = durationInFrames;
  const imageDuration = interval * fps;
  const currentIndex = Math.min(images.length - 1, Math.floor(frame / imageDuration));
  const nextIndex = Math.min(images.length - 1, currentIndex + 1);
  const localProgress = (frame % imageDuration) / imageDuration;

  const currentImg = images[currentIndex];
  const nextImg = images[nextIndex];

  if (transition === "cut" || currentIndex === nextIndex) {
    return <ImageKenBurns imageUrl={currentImg.url} kenBurns={currentImg.kenBurns} durationInFrames={durationInFrames} fps={fps} width={width} height={height} />;
  }

  return (
    <AbsoluteFill>
      <ImageKenBurns
        imageUrl={currentImg.url}
        kenBurns={currentImg.kenBurns}
        durationInFrames={durationInFrames}
        fps={fps}
        width={width}
        height={height}
        opacity={transition === "crossfade" ? 1 - localProgress : 1}
      />
      {transition === "crossfade" && (
        <ImageKenBurns
          imageUrl={nextImg.url}
          kenBurns={nextImg.kenBurns}
          durationInFrames={durationInFrames}
          fps={fps}
          width={width}
          height={height}
          opacity={localProgress}
        />
      )}
    </AbsoluteFill>
  );
}

export function ImageBackground({
  image,
  gallery,
  kenBurns,
  durationInFrames,
  fps,
  width,
  height,
}: {
  image?: { url: string; kenBurns?: any; attribution?: string; alt?: string };
  gallery?: { images: { url: string; kenBurns?: any; attribution?: string; alt?: string }[]; transition?: "crossfade" | "slide" | "zoom" | "cut"; interval?: number };
  kenBurns?: any;
  durationInFrames: number;
  fps: number;
  width: number;
  height: number;
}) {
  if (gallery && gallery.images.length > 0) {
    return <ImageGalleryRenderer images={gallery.images} transition={gallery.transition} interval={gallery.interval} durationInFrames={durationInFrames} fps={fps} width={width} height={height} />;
  }
  if (image && image.url) {
    return <ImageKenBurns imageUrl={image.url} kenBurns={image.kenBurns ?? kenBurns} durationInFrames={durationInFrames} fps={fps} width={width} height={height} />;
  }
  return null;
}