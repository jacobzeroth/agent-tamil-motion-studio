import "dotenv/config";
import { initDb, listProjects, seedDemo } from "../server/store";

initDb();
const result = seedDemo();
if (result.seeded) {
  console.log("Demo project seeded.");
} else if (result.project) {
  console.log("Demo project already exists — nothing to do.");
} else {
  console.error("Could not seed demo: content/demo-storyboard.json or demo-vo.json is missing.");
  process.exitCode = 1;
}

for (const project of listProjects()) {
  console.log(
    `  ${project.slug.padEnd(24)} ${String(project.sceneCount).padStart(2)} scenes  ${(
      project.durationMs / 1000
    ).toFixed(1)}s  ${project.status}`,
  );
}
