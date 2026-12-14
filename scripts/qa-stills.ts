import fs from "node:fs";
import path from "node:path";
import { bundle } from "@remotion/bundler";
import { renderStill, selectComposition } from "@remotion/renderer";
import { ROOT } from "../server/config";

/**
 * Render QA stills for a project timeline without a full MP4 render.
 *
 * Usage:
 *   npx tsx scripts/qa-stills.ts <projectId> <seconds,seconds,...> [aspect]
 */
const projectId = process.argv[2];
const times = (process.argv[3] || "2,8,13")
  .split(",")
  .map((value) => Number(value))
  .filter((value) => Number.isFinite(value) && value >= 0);
const aspect = process.argv[4] || "16:9";

if (!projectId || !times.length) {
  console.error("Usage: npx tsx scripts/qa-stills.ts <projectId> <seconds,seconds,...> [aspect]");
  process.exit(1);
}

const response = await fetch(
  `http://127.0.0.1:4317/api/projects/${projectId}/timeline?aspect=${encodeURIComponent(aspect)}`,
);
if (!response.ok) {
  console.error(response.status, await response.text());
  process.exit(1);
}
const timeline = (await response.json()) as Record<string, unknown>;

const serveUrl = await bundle({
  entryPoint: path.join(ROOT, "src", "remotion", "index.ts"),
  publicDir: path.join(ROOT, "public"),
});
const inputProps = { timeline, subtitles: true };
const composition = await selectComposition({
  serveUrl,
  id: String(timeline.compositionId ?? "AgentTamilLandscape"),
  inputProps,
});

const outputDir = path.join(ROOT, "out", "qa");
fs.mkdirSync(outputDir, { recursive: true });
for (const seconds of times) {
  const frame = Math.min(
    Math.max(0, Math.round(seconds * composition.fps)),
    composition.durationInFrames - 1,
  );
  const output = path.join(outputDir, `${projectId}-${seconds.toFixed(2).replace(".", "_")}.png`);
  await renderStill({
    serveUrl,
    composition,
    output,
    frame,
    inputProps,
    imageFormat: "png",
  });
  console.log(`${frame} → ${path.relative(ROOT, output)}`);
}
