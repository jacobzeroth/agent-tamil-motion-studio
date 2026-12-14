import { staticFile } from "remotion";

/**
 * Fonts are loaded at runtime from the public folder.
 *
 * A CSS `url('/fonts/...')` works in Vite but the Remotion bundler tries to
 * resolve it as a module at build time and fails. `staticFile()` resolves
 * correctly in both the studio Player and the renderer, so all font access
 * goes through it.
 */
const FACES = [
  { family: "Inter", file: "fonts/inter.woff2", weight: "100 900" },
  { family: "Noto Sans Tamil", file: "fonts/noto-sans-tamil.woff2", weight: "100 900" },
  { family: "JetBrains Mono", file: "fonts/jetbrains-mono.woff2", weight: "400 700" },
] as const;

let pending: Promise<void> | null = null;

export function loadVideoFonts(): Promise<void> {
  if (typeof document === "undefined") return Promise.resolve();
  if (!pending) {
    pending = (async () => {
      await Promise.all(
        FACES.map(async ({ family, file, weight }) => {
          const face = new FontFace(
            family,
            `url(${staticFile(file)}) format("woff2")`,
            { weight, style: "normal", display: "block" },
          );
          await face.load();
          document.fonts.add(face);
        }),
      );
      // Make sure the specific weights used by the compositions are ready
      // before the first frame is painted.
      await Promise.all([
        document.fonts.load('400 32px "Noto Sans Tamil"'),
        document.fonts.load('500 32px "Noto Sans Tamil"'),
        document.fonts.load('600 64px "Noto Sans Tamil"'),
        document.fonts.load('400 32px "Inter"'),
        document.fonts.load('600 64px "Inter"'),
        document.fonts.load('400 24px "JetBrains Mono"'),
        document.fonts.load('500 24px "JetBrains Mono"'),
      ]).catch(() => undefined);
    })().catch((error) => {
      pending = null;
      throw error;
    });
  }
  return pending;
}
