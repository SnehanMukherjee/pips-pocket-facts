// Renders every episode in the registry to out/<name>.mp4.
// Reads the composition ids and output filenames straight from the episode
// JSONs so it stays in sync as episodes are added.
import { readFileSync, readdirSync } from "node:fs";
import { spawnSync } from "node:child_process";

const root = new URL("..", import.meta.url).pathname;
const episodesDir = `${root}episodes`;

// filename "gps-relativity.json" -> composition id "GpsRelativity"
function toCompositionId(fileBase) {
  return fileBase
    .split("-")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join("");
}

const files = readdirSync(episodesDir).filter((f) => f.endsWith(".json"));
if (files.length === 0) {
  console.error("No episodes found in episodes/");
  process.exit(1);
}

let failed = 0;
for (const file of files) {
  const base = file.replace(/\.json$/, "");
  const id = toCompositionId(base);
  const out = `out/${base}.mp4`;
  console.log(`\n=== Rendering ${id} -> ${out} ===`);
  const res = spawnSync(
    "npx",
    ["remotion", "render", id, out],
    { stdio: "inherit", cwd: root, shell: process.platform === "win32" },
  );
  if (res.status !== 0) {
    console.error(`Render failed for ${id}`);
    failed++;
  }
}

if (failed > 0) {
  console.error(`\n${failed} render(s) failed.`);
  process.exit(1);
}
console.log(`\nAll ${files.length} episode(s) rendered to out/.`);
