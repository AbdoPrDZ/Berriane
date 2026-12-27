// Reads the collected maps, and brings them to metres.

import { readFileSync } from "node:fs";
import sharp from "sharp";
import { toPlace } from "../../ui/src/core/place.ts";
import { areaOf, type Point } from "../../ui/src/core/shapes.ts";
import { download, FROM, readJson } from "../lib/files.ts";
import { Raster } from "./raster.ts";

export interface OsmThing {
  type: "node" | "way" | "relation";
  id: number;
  lat?: number;
  lon?: number;
  geometry?: { lat: number; lon: number }[];
  tags?: Record<string, string>;
}

const point = ({ lat, lon }: { lat: number; lon: number }): Point => {
  const { x, z } = toPlace(lat, lon);
  return [x, z];
};

export function readOsm() {
  const all = (JSON.parse(readFileSync(download(FROM.osm), "utf8")) as { elements: OsmThing[] })
    .elements;
  const lineOf = (thing: OsmThing) => thing.geometry!.map(point);
  const ringOf = (thing: OsmThing) => lineOf(thing).slice(0, -1);
  return {
    ways: all.filter(({ type, geometry }) => type === "way" && geometry),
    lineOf,
    ringOf,
    ring: (id: number) => ringOf(all.find((one) => one.type === "way" && one.id === id)!),
  };
}

/** The outlines of buildings found by Microsoft, as they are in the file: not yet shifted. */
export function readOutlines(): Point[][] {
  const all = JSON.parse(readFileSync(download(FROM.microsoft), "utf8")) as {
    geometry: { coordinates: [lon: number, lat: number][][] };
  }[];
  return all.map(({ geometry }) =>
    geometry.coordinates[0]!.slice(0, -1).map(([lon, lat]) => point({ lat, lon })),
  );
}

/** How green the satellite picture is, from 0 for bare ground to 1 for a dense grove. 10 m cells. */
export async function readGreen(
  not: readonly { box: number[] }[] = [],
): Promise<{ green: Raster; bright: Raster }> {
  const { data, info } = await sharp(download(FROM.sentinel))
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  // The picture covers 3.730 to 3.805 E and 32.795 to 32.860 N.
  const from = toPlace(32.86, 3.73);
  const to = toPlace(32.795, 3.805);
  const green = new Raster(from.x, from.z, to.x, to.z, 10);
  const bright = new Raster(from.x, from.z, to.x, to.z, 10);
  for (let i = 0; i < green.cells.length; i++) {
    const [x, z] = green.place(i);
    const u = Math.floor(((x - from.x) / (to.x - from.x)) * info.width);
    const v = Math.floor(((z - from.z) / (to.z - from.z)) * info.height);
    const at = (v * info.width + u) * 3;
    const [r, g, b] = [data[at]!, data[at + 1]!, data[at + 2]!];
    // Palms are dark, and not much redder than green. Everything else here is bright and warm. The limits were set beside
    // the aerial view, so the edge of the grove is the same on both.
    const dark = Math.min(1, Math.max(0, (222 - r) / 85));
    const cool = Math.min(1, Math.max(0, (62 - (r - g)) / 40));
    const isOther = not.some(({ box }) => x > box[0]! && z > box[1]! && x < box[2]! && z < box[3]!);
    green.cells[i] = isOther ? 0 : dark * cool;
    bright.cells[i] = (r + g + b) / 765;
  }
  return { green, bright };
}

/** The outline of the ksar traced on the aerial view. It is only used to compare with the new one. */
export const readTracedRing = (): Point[] =>
  readJson<[number, number][]>("assets/download/maps/ksar_ring_traced_lonlat.json").map(
    ([lon, lat]) => point({ lat, lon }),
  );

/** Moves the outlines to fit the streets. Found by `findShift`, see the notes of phase 2. */
export const moved = (ring: Point[], [dx, dz]: Point): Point[] =>
  ring.map(([x, z]) => [x + dx, z + dz]);

/**
 * How far outlines have to be moved so they leave the streets free: the shift for which the fewest places on a street
 * lie inside an outline.
 */
export function findShift(outlines: Point[][], onStreets: Point[], most = 14): Point {
  const xs = onStreets.map(([x]) => x);
  const zs = onStreets.map(([, z]) => z);
  const plan = new Raster(
    Math.min(...xs) - 30,
    Math.min(...zs) - 30,
    Math.max(...xs) + 30,
    Math.max(...zs) + 30,
    0.5,
  );
  for (const ring of outlines) if (areaOf(ring) < 2000) plan.fill(ring, 1);
  let best: Point = [0, 0];
  let least = Infinity;
  for (let dx = -4; dx <= most; dx += 0.5)
    for (let dz = -8; dz <= 8; dz += 0.5) {
      let hit = 0;
      for (const [x, z] of onStreets) hit += plan.at(x - dx, z - dz);
      // Of two shifts that fit alike, the smaller one.
      const cost = hit / onStreets.length + 0.0008 * Math.hypot(dx - 4.5, dz - 2.5);
      if (cost < least) [least, best] = [cost, [dx, dz]];
    }
  return best;
}
