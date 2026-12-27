// Fails when something is published that may not be, or when nobody knows where it comes from:
//   npm run check:sources
//   npm run check:sources -- --update     after a change in assets/download/, to make the list again

import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { checkSources, listReferenceOnly } from "./lib/sources.ts";

const root = join(import.meta.dirname, "..");
const downloads = join(root, "assets/download");
const data = join(root, "data");

if (process.argv.includes("--update")) {
  const { list, problems } = await listReferenceOnly(downloads);
  if (problems.length > 0) {
    console.error(`${problems.join("\n")}\nThe list was not changed.`);
    process.exit(1);
  }
  writeFileSync(join(data, "reference-only.json"), `${JSON.stringify(list, null, 2)}\n`);
  console.log(`data/reference-only.json: ${list.files.length} files.`);
}

const { problems, notes, checked } = await checkSources({
  downloads,
  site: join(root, "ui/public"),
  build: join(root, "dist"),
  data,
});
for (const note of notes) console.log(`Note: ${note}.`);
if (problems.length > 0) {
  console.error(problems.map((problem) => `Problem: ${problem}.`).join("\n"));
  process.exit(1);
}
console.log(
  `Sources are in order: ${checked.published} published files, none of the ${checked.forbidden} forbidden ones.`,
);
