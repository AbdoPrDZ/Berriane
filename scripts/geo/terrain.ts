// The bare ground, from a height model that measured roofs and treetops.

import sharp from "sharp";
import { Ground, heightIn, storeHeights, type Grid } from "../../ui/src/core/ground.ts";
import { pack } from "../../ui/src/core/pack.ts";
import { toDegrees } from "../../ui/src/core/place.ts";
import { centreOf, distance, inside, nearestOn, type Point } from "../../ui/src/core/shapes.ts";
import type { StreetMap } from "../../ui/src/core/streets.ts";
import type { Corrections } from "../../ui/src/data/schemas.ts";
import { CREDITS, download, FROM, publish, squeeze } from "../lib/files.ts";
import { Raster } from "./raster.ts";

/** Heights with roofs and trees, every second of arc, around the town up to the horizon. */
export async function readSurface() {
  const file = sharp(download(FROM.copernicus), { limitInputPixels: false });
  // The file covers one degree, from 33 N 3 E, with 3600 cells each way.
  const north = Math.floor((33 - 32.955) * 3600);
  const west = Math.floor((3.61 - 3) * 3600);
  const area = { left: west, top: north, width: 1110, height: 900 };
  const { data, info } = await file
    .extract(area)
    .raw({ depth: "float" })
    .toBuffer({ resolveWithObject: true });
  const all = new Float32Array(data.buffer, data.byteOffset, data.byteLength / 4);
  const cell = (i: number, j: number) => {
    const u = Math.min(info.width - 1, Math.max(0, i));
    const v = Math.min(info.height - 1, Math.max(0, j));
    return all[(v * info.width + u) * info.channels]!;
  };
  // Curves instead of straight lines between the cells, so hills have no edges.
  const curve = (a: number, b: number, c: number, d: number, t: number) =>
    b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
  return (x: number, z: number) => {
    const { lat, lon } = toDegrees({ x, z });
    const u = (lon - 3) * 3600 - west;
    const v = (33 - lat) * 3600 - north;
    const [i, j] = [Math.floor(u), Math.floor(v)];
    const row = (k: number) =>
      curve(cell(i - 1, k), cell(i, k), cell(i + 1, k), cell(i + 2, k), u - i);
    return curve(row(j - 1), row(j), row(j + 1), row(j + 2), v - j);
  };
}

/** How much of the ground is under roofs or trees, and how high these stand on average. */
const ROOFS = { ksar: 6.6, town: 5.6 };
const PALMS = 5.5;

/** The three grids: the ksar with the nearest groves, the town, and the land up to the horizon. */
const GRIDS = {
  ksar: { x0: -700, z0: -820, x1: 900, z1: 900, step: 2 },
  town: { x0: -4104, z0: -4104, x1: 4104, z1: 4104, step: 12 },
  land: { x0: -13440, z0: -13440, x1: 13440, z1: 13440, step: 96 },
};

const gridOf = (
  { x0, z0, x1, z1, step }: (typeof GRIDS)[keyof typeof GRIDS],
  height: (x: number, z: number) => number,
): Grid => {
  const [nx, nz] = [Math.round((x1 - x0) / step) + 1, Math.round((z1 - z0) / step) + 1];
  const heights = new Float32Array(nx * nz);
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++) heights[j * nx + i] = height(x0 + i * step, z0 + j * step);
  return { x0, z0, step, nx, nz, heights };
};

/** Returns the ground as the application gets it, with its small rounding. */
export async function makeTerrain(
  outlines: Point[][],
  ksar: Point[],
  /** Where the satellite picture is green, and the same with all groves that are drawn. */
  { green, planted }: { green: Raster; planted: Raster },
  streets: StreetMap,
  squares: Point[][],
  wadis: { width: number; line: Point[] }[],
  terraces: Corrections["terraces"],
) {
  const surface = await readSurface();
  const { x0, z0, x1, z1, step } = GRIDS.town;

  // The share of each place that is covered by roofs, seen as coarsely as the height model sees it.
  const roofs = new Raster(x0, z0, x1, z1, 4);
  for (const ring of outlines) roofs.fill(ring, ROOFS.town);
  const within = new Raster(x0, z0, x1, z1, 4);
  within.fill(ksar, 1);
  // Many houses of the ksar have no outline, so there the streets say what is not built.
  within.cells.forEach((yes, i) => {
    if (!yes) return;
    const free = streets.clear(roofs.place(i), 8) < 0;
    roofs.cells[i] = free ? 0 : ROOFS.ksar * (roofs.cells[i] ? 1 : 0.7);
  });
  roofs.smooth(22);

  const raw = new Raster(x0, z0, x1 + step, z1 + step, step);
  const loose = new Raster(x0, z0, x1 + step, z1 + step, step);
  for (let i = 0; i < raw.cells.length; i++) {
    const x = x0 + (i % raw.nx) * step;
    const z = z0 + Math.floor(i / raw.nx) * step;
    const trees = green.at(x, z) * PALMS;
    const over = Math.max(roofs.at(x, z), trees);
    raw.cells[i] = surface(x, z) - over;
    loose.cells[i] = Math.min(1, over / 2.5);
  }
  // Where nothing stands the ground is known, and stays nearly as it was measured. Elsewhere it is smoothed.
  const soft = new Raster(x0, z0, x1 + step, z1 + step, step);
  soft.cells.set(raw.cells);
  soft.smooth(34);
  const light = new Raster(x0, z0, x1 + step, z1 + step, step);
  light.cells.set(raw.cells);
  light.smooth(12);
  loose.smooth(24);
  const town = gridOf(GRIDS.town, (x, z) => {
    const i = Math.round((z - z0) / step) * raw.nx + Math.round((x - x0) / step);
    const share = loose.cells[i]!;
    return light.cells[i]! * (1 - share) + soft.cells[i]! * share;
  });

  // Far away the measured surface is good enough.
  const land = gridOf(GRIDS.land, (x, z) => {
    const inside = Math.min(x - x0, x1 - x, z - z0, z1 - z);
    return inside > 0 ? heightIn(town, x, z) : surface(x, z);
  });
  // The two meet without a step.
  town.heights.forEach((height, i) => {
    const x = x0 + (i % town.nx) * step;
    const z = z0 + Math.floor(i / town.nx) * step;
    const share = Math.min(1, Math.min(x - x0, x1 - x, z - z0, z1 - z) / 240);
    if (share < 1) town.heights[i] = heightIn(land, x, z) * (1 - share) + height * share;
  });

  // A street is level from side to side: it takes the height of its middle line.
  const box = GRIDS.ksar;
  const sloping = (x: number, z: number) => {
    const plain = heightIn(town, x, z);
    const edge = Math.min(x - box.x0, box.x1 - x, z - box.z0, box.z1 - z) / 20;
    const bed = bedAt([x, z], wadis);
    const [first] = streets.near([x, z], 16);
    if (!first) return plain - bed.deep * Math.min(1, edge);
    // The bank beside a road is wider than the step beside an alley.
    const bank = Math.min(9, Math.max(2.5, first.street.width));
    const beside = 1 - Math.max(0, first.far - first.street.width / 2) / bank;
    const share = Math.min(1, Math.max(0, beside));
    const level = plain + (heightIn(town, first.at[0], first.at[1]) - plain) * share;
    // A street goes down into the bed and up again, but not as steeply as the bank beside it.
    const deep = bed.deep * (1 - share) + bed.ford * share;
    return plain + (level - deep - plain) * Math.min(1, edge);
  };
  // A square was levelled when it was built. The height model is too coarse to show it.
  const flat = squares.map((ring) => ({ ring, middle: sloping(...centreOf(ring)) }));
  const near = gridOf(box, (x, z) => {
    const plain = flat.reduce(
      (height, { ring, middle }) =>
        height + (middle - height) * 0.65 * eased(1 - outsideOf([x, z], ring) / 9),
      sloping(x, z),
    );
    return terraces.reduce((height, { edge }) => terraceAt([x, z], edge, height), plain);
  });

  const grids = [near, town, land];
  const packed = pack(
    {
      grids: grids.map(({ x0, z0, step, nx, nz }) => ({ x0, z0, step, nx, nz })),
      green: { x0: green.x0, z0: green.z0, step: green.step, nx: green.nx, nz: green.nz },
    },
    {
      ...Object.fromEntries(grids.map((grid, i) => [`grid${i}`, storeHeights(grid)])),
      green: Uint8Array.from(planted.cells, (value) => Math.round(value * 255)),
    },
  );
  publish("terrain.bin", squeeze(packed), {
    title: "Heights of the ground, and where it is green",
    credits: [CREDITS.copernicus, CREDITS.osm, CREDITS.microsoft, CREDITS.sentinel],
    from: [FROM.copernicus, FROM.osm, FROM.microsoft, FROM.sentinel],
    changes:
      "Roofs and trees were taken away by an estimate, then smoothed and levelled along the streets",
  });
  return Ground.from(packed);
}

/**
 * The ground on a terrace and beside it. Within, every side counts the more the nearer it is, so the ground meets the
 * heights given for its edge. Outside it eases back to the ground as it was.
 */
export function terraceAt(p: Point, edge: Corrections["terraces"][number]["edge"], plain: number) {
  let [sum, all, far, soft, height] = [0, 0, Infinity, 1, 0];
  edge.forEach(([ax, az, ay, as], i) => {
    const [bx, bz, by, bs] = edge[(i + 1) % edge.length]!;
    const near = nearestOn(p, [ax, az], [bx, bz]);
    const own = ay + (by - ay) * near.t;
    if (near.far < far) [far, soft, height] = [near.far, as + (bs - as) * near.t, own];
    const weight = distance([ax, az], [bx, bz]) / Math.max(0.05, near.far) ** 2;
    sum += own * weight;
    all += weight;
  });
  const ring = edge.map(([x, z]): Point => [x, z]);
  if (inside(p, ring)) return sum / all;
  return plain + (height - plain) * eased(1 - far / soft);
}

/**
 * How far a wadi bed lies below its banks. Photographs of the Zergui show about the height of a person. The satellite picture
 * shows only where the bed runs.
 */
const BED = 1.5;
const eased = (t: number) => {
  const u = Math.min(1, Math.max(0, t));
  return u * u * (3 - 2 * u);
};
function bedAt(p: Point, wadis: { width: number; line: Point[] }[]) {
  let [deep, ford] = [0, 0];
  for (const { width, line } of wadis) {
    let far = Infinity;
    for (let i = 1; i < line.length; i++)
      far = Math.min(far, nearestOn(p, line[i - 1]!, line[i]!).far);
    const half = width / 2;
    deep = Math.max(deep, BED * eased((half + 1.2 - far) / 2.4));
    ford = Math.max(ford, BED * 0.8 * eased((half + 9 - far) / (half + 6)));
  }
  return { deep, ford };
}

/** Metres between a place and a ring, 0 inside. */
const outsideOf = (p: Point, ring: Point[]) =>
  inside(p, ring)
    ? 0
    : Math.min(
        ...ring.map((a, i) => distance(p, nearestOn(p, a, ring[(i + 1) % ring.length]!).at)),
      );
