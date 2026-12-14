import "dotenv/config";
import type { Aspect } from "../src/shared/types";
import { getJob, initDb, seedDemo } from "../server/store";
import { enqueueRender } from "../server/render";

function arg(name: string, fallback: string): string {
  const prefix = `--${name}=`;
  const found = process.argv.find((value) => value.startsWith(prefix));
  return found ? found.slice(prefix.length) : fallback;
}

const projectId = arg("project", "demo");
const aspect = arg("aspect", "16:9") as Aspect;

if (!["16:9", "9:16", "1:1"].includes(aspect)) {
  console.error(`Unknown aspect "${aspect}". Use 16:9, 9:16 or 1:1.`);
  process.exit(1);
}

initDb();
seedDemo();

console.log(`Rendering ${projectId} at ${aspect}…`);
const job = enqueueRender(projectId, aspect);
let last = "";

const timer = setInterval(() => {
  const current = getJob(job.id);
  if (!current) return;
  const line = `${current.status.padEnd(7)} ${String(Math.round(current.progress)).padStart(3)}%  ${current.message}`;
  if (line !== last) {
    console.log(line);
    last = line;
  }
  if (current.status === "done") {
    clearInterval(timer);
    console.log(`\nDone → ${current.output}`);
    process.exit(0);
  }
  if (current.status === "error" || current.status === "cancelled") {
    clearInterval(timer);
    console.error(`\nRender failed: ${current.error ?? current.message}`);
    process.exit(1);
  }
}, 1200);
