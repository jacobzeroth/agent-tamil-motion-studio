import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const DATA_DIR = path.join(ROOT, "data");
export const PROJECTS_DIR = path.join(ROOT, "projects");
export const PUBLIC_PROJECTS_DIR = path.join(ROOT, "public", "projects");
export const OUT_DIR = path.join(ROOT, "out");
export const DB_PATH = path.join(DATA_DIR, "studio.db");

export const PORT = Number(process.env.PORT || 4317);

export function ensureDirs(): void {
  for (const dir of [DATA_DIR, PROJECTS_DIR, PUBLIC_PROJECTS_DIR, OUT_DIR]) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

export function projectDir(slug: string): string {
  return path.join(PROJECTS_DIR, safeSlug(slug));
}

export function publicProjectDir(slug: string): string {
  return path.join(PUBLIC_PROJECTS_DIR, safeSlug(slug));
}

export function safeSlug(slug: string): string {
  const cleaned = slug.replace(/[^a-zA-Z0-9_-]/g, "");
  if (!cleaned || cleaned !== slug) {
    throw new Error(`Invalid project slug: ${slug}`);
  }
  return cleaned;
}

export function ensureProjectDirs(slug: string): void {
  const base = projectDir(slug);
  for (const sub of ["audio", "audio/segments", "transcript", "storyboard", "assets", "renders"]) {
    fs.mkdirSync(path.join(base, sub), { recursive: true });
  }
  fs.mkdirSync(path.join(publicProjectDir(slug), "audio"), { recursive: true });
}

export function slugify(title: string, fallback: string): string {
  const latin = title
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return latin || fallback;
}

export function writeJson(file: string, value: unknown): void {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`, "utf8");
}

export function readJson<T>(file: string, fallback: T): T {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8")) as T;
  } catch {
    return fallback;
  }
}
