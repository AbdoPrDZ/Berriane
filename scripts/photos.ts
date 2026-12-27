// Works out from where the photographs of data/photos.json were taken, and measures with them:
//   npm run photos
// Fails when a photograph that is marked for measuring misses the limit.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";
import { Ground } from "../ui/src/core/ground.ts";
import { fitPhoto, measure } from "../ui/src/core/photo-fit.ts";
import { photoRecords } from "../ui/src/data/schemas.ts";

const root = join(import.meta.dirname, "..");
const { limit, photos } = photoRecords.parse(
  JSON.parse(readFileSync(join(root, "data/photos.json"), "utf8")),
);
const ground = Ground.from(gunzipSync(readFileSync(join(root, "ui/public/assets/terrain.bin"))));
const heights = (x: number, z: number) => ground.at(x, z);
const degrees = (value: number) => ((value * 180) / Math.PI).toFixed(1);

for (const photo of photos) {
  if (photo.use === "look") {
    console.log(`${photo.id}: for looking only. ${photo.why}`);
  } else {
    const fit = fitPhoto(photo, heights);
    const { eye, miss, each, names } = fit;
    const good = miss <= limit;
    console.log(
      `${photo.id}: ${good ? "within the limit" : "MISSES THE LIMIT"}, ${(miss * 100).toFixed(2)} % of the width.\n` +
        `  camera at ${eye.x.toFixed(0)}, ${eye.z.toFixed(0)}, height ${eye.y.toFixed(1)}, turned ${degrees(eye.turn)}, down ${degrees(eye.tilt)}, lens ${eye.lens.toFixed(2)}`,
    );
    names.forEach((name, i) =>
      console.log(`    ${(each[i]! * photo.size[0]!).toFixed(0).padStart(3)} px  ${name}`),
    );
    if (!good) process.exitCode = 1;
  }
  for (const { thing, what, at, rows } of photo.sizes ?? []) {
    // A mark that only says left or right does not spoil a height or a width.
    const own = photo.marks?.some((mark) => mark.thing === thing && mark.seen.length > 1);
    const alone = fitPhoto(photo, heights, own ? thing : undefined);
    const base = photo.level ?? ground.at(at[0]!, at[1]!);
    const list = measure(photo, alone.eye, at, rows).map(
      ({ height, width }) => `${(height - base).toFixed(1)} m up: ${width.toFixed(2)} m wide`,
    );
    console.log(`  ${what}\n    ${list.join("\n    ")}`);
  }
  if (photo.outline) {
    const { corner, tips, foot, rows } = photo.outline;
    // Seen on a corner, a square tower looks wider than its side.
    const turn = Math.atan2(
      Math.min(corner[1]! - corner[0]!, corner[2]! - corner[1]!),
      Math.max(corner[1]! - corner[0]!, corner[2]! - corner[1]!),
    );
    const wider = Math.cos(turn) + Math.sin(turn);
    console.log(
      `  Outline of ${photo.outline.thing}, part of the height from the tips down, and width as a share of the height:\n    ` +
        rows
          .map(
            ([left, right, y]) =>
              `${((y! - tips) / (foot - tips)).toFixed(2)}: ${((right! - left!) / wider / (foot - tips)).toFixed(3)}`,
          )
          .join("   "),
    );
  }
}
