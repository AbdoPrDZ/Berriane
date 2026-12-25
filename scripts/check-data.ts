// Fails when the data of the town contradicts itself:
//   npm run check:data

import { join } from "node:path";
import { checkData } from "./lib/data.ts";

const { problems, notes, checked } = checkData(join(import.meta.dirname, ".."));
for (const note of notes) console.log(`Note: ${note}.`);
if (problems.length > 0) {
  console.error(problems.map((problem) => `Problem: ${problem}.`).join("\n"));
  process.exit(1);
}
console.log(
  `The data is in order: ${checked.landmarks} landmarks, ${checked.streets} streets, ${checked.photographs} photographs.`,
);
