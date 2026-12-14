import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DIST = path.join(ROOT, "dist");
const FONTS_DIR = path.join(ROOT, "public", "fonts");
const OUTPUT = path.join(ROOT, "agent-tamil-studio.html");

const indexPath = path.join(DIST, "index.html");
if (!fs.existsSync(indexPath)) {
  console.error("dist/index.html not found — run `npm run build` first.");
  process.exit(1);
}

let html = fs.readFileSync(indexPath, "utf8");

// Inline fonts referenced from CSS as data URIs so file:// has Tamil type.
function fontDataUri(fontPath) {
  const file = path.join(FONTS_DIR, path.basename(fontPath));
  if (!fs.existsSync(file)) return fontPath;
  const b64 = fs.readFileSync(file).toString("base64");
  return `data:font/woff2;base64,${b64}`;
}

function inlineCss(css) {
  return css.replace(/url\((['"]?)(\/fonts\/[^)'"]+)\1\)/g, (_m, _q, url) => `url("${fontDataUri(url)}")`);
}

// Inline stylesheet asset(s).
html = html.replace(/<link[^>]+rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/g, (match, href) => {
  const file = path.join(DIST, href.replace(/^\//, ""));
  if (!fs.existsSync(file)) return match;
  const css = inlineCss(fs.readFileSync(file, "utf8"));
  return `<style>\n${css}\n</style>`;
});

// Inline module script asset(s). Escape any closing </script> in bundled
// code so inlining cannot break the host document.
html = html.replace(/<script[^>]+type="module"[^>]*src="([^"]+)"[^>]*><\/script>/g, (match, src) => {
  const file = path.join(DIST, src.replace(/^\//, ""));
  if (!fs.existsSync(file)) return match;
  const js = fs.readFileSync(file, "utf8").replace(/<\/script/gi, "<\\/script");
  return `<script type="module">\n${js}\n</script>`;
});

// Any remaining absolute asset refs (shouldn't be any) get a clear warning.
const leftovers = [...html.matchAll(/(?:src|href)="(\/(?:assets|fonts)\/[^"]+)"/g)].map((m) => m[1]);
if (leftovers.length) {
  console.warn("Warning: un-inlined asset refs remain:", leftovers.slice(0, 5).join(", "));
}

fs.writeFileSync(OUTPUT, html, "utf8");
const mb = (fs.statSync(OUTPUT).size / (1024 * 1024)).toFixed(2);
console.log(`Wrote ${path.relative(ROOT, OUTPUT)} (${mb} MB)`);
console.log("Open it directly in a browser (double-click). Keep `npm run dev:api` running for data, transcription and rendering.");
