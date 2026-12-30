// Works out the light of a zone from everything that stands in it.

import { heightIn } from "../core/ground.ts";
import { SHADE_BASE, toHalf } from "../core/half.ts";
import { PALMS } from "../core/plants.ts";
import {
  build,
  groundHeights,
  shadeOf,
  shadeTrees,
  skyAround,
  softened,
  sunnyAround,
  type Around,
  type Heights,
} from "../core/shade.ts";
import { square, ZONES, type Zone } from "./frames.ts";
import { drawHouses } from "../world/architecture/ksar/draw.ts";
import { drawLandmarks } from "../world/landmarks/draw.ts";
import { boxOf } from "../core/shapes.ts";
import type { Quarter } from "../core/houses.ts";
import { drawSimple } from "../world/architecture/town/simple.ts";
import type { Solid } from "../world/shapes/builder.ts";
import type { Town } from "../world/town.ts";
import { drawGardens } from "../world/vegetation/gardens.ts";

/** The land far around, for shade that comes in from beyond the edge of a picture. */
const WIDE = square(0, 0, 8200, 8200, 20);

export interface Prepared {
  heights: Heights;
  /** The ground without anything on it. */
  bare: Float32Array;
  around: Around;
  land: Heights;
}

/** What stands there instead of ordinary houses. */
export interface Instead {
  /** Numbers of houses: those of the ksar first, then those outside. */
  gone: ReadonlySet<number>;
  shapes: Pick<Solid, "position" | "index">[];
}

/** Everything that does not depend on the hour. */
export function prepare(
  zone: Zone,
  town: Town,
  outside: readonly Quarter[],
  { gone, shapes }: Instead = { gone: new Set(), shapes: [] },
): Prepared {
  const { ground, houses, designs, given, grove } = town;
  const at = (x: number, z: number) => ground.at(x, z);
  const heights = groundHeights(ZONES[zone], at);
  const bare = heights.floor.slice();
  if (zone !== "valley") {
    const which = [...houses.keys()].filter((i) => !gone.has(i));
    for (const { position, index } of shapes) build(heights, position, index);
    const all = drawHouses(which, houses, designs, at, 2, given);
    build(heights, all.position, all.index);
    const { x0, z0, nx, nz, step } = ZONES[zone];
    const near = outside.flatMap(({ ring }, i) => {
      if (gone.has(houses.length + i)) return [];
      const box = boxOf(ring);
      return box.x1 > x0 && box.x0 < x0 + nx * step && box.z1 > z0 && box.z0 < z0 + nz * step
        ? [i]
        : [];
    });
    const simple = drawSimple(near, outside);
    build(heights, simple.position, simple.index);
    for (const { shapes } of drawLandmarks(town)) {
      const { position, index } = shapes[1]!;
      build(heights, position, index);
    }
    for (const { shape } of drawGardens(grove, at)) build(heights, shape.position, shape.index);
  }
  shadeTrees(
    heights,
    grove.plants.map((one) => ({
      at: one.at,
      top: at(...one.at) + one.tall + (one.kind < PALMS ? 0.8 : 0),
      // A crown lets a part of the light through, so its shade is smaller than its leaves reach.
      wide: one.kind < PALMS ? 2.4 : one.tall * 0.38,
    })),
  );
  return {
    heights,
    bare,
    around: skyAround(heights, zone === "valley" ? 10 : 16),
    land: groundHeights(WIDE, at),
  };
}

export interface Lit {
  /** Pairs of half floats above `SHADE_BASE`: up to which height it is in the shade, and the height of the ground. */
  shade: Uint16Array;
  /** Four bytes: sky, height of the floor, rise of the surroundings, sunlit ground. Half as fine as the shade. */
  around: Uint8Array;
}

/** The light of one hour. After sunset there is no shade, because nothing shines from one direction. */
export function light(
  { heights, bare, around, land }: Prepared,
  way: readonly [number, number, number],
): Lit {
  const night = way[1] <= 0;
  const {
    floor,
    frame: { nx, nz },
  } = heights;
  const count = floor.length;
  const shade = new Uint16Array(count * 2);
  let sunny: Float32Array | undefined;
  if (!night) {
    const wide = shadeOf(land, way);
    const { x0, z0, step } = land.frame;
    const grid = { ...land.frame, x0: x0 + step / 2, z0: z0 + step / 2, heights: wide };
    const limit = shadeOf(heights, way, (x, z) => heightIn(grid, x, z));
    sunny = sunnyAround(heights, limit, 6);
    const smooth = softened(heights, limit);
    for (let i = 0; i < count; i++) shade[i * 2] = toHalf(smooth[i]! - SHADE_BASE);
  } else shade.fill(toHalf(-1000));
  for (let i = 0; i < count; i++) shade[i * 2 + 1] = toHalf(bare[i]! - SHADE_BASE);
  // Of four points the lowest one is kept: where a street meets a house, the light of the street counts for the wall.
  const [wide, tall] = [nx / 2, nz / 2];
  const out = new Uint8Array(wide * tall * 4);
  for (let j = 0; j < tall; j++)
    for (let i = 0; i < wide; i++) {
      let at = (j * nx + i) * 2;
      for (const other of [at + 1, at + nx, at + nx + 1])
        if (floor[other]! < floor[at]!) at = other;
      const to = (j * wide + i) * 4;
      out[to] = around.sky[at]! * 255 + 0.5;
      out[to + 1] = Math.min(255, Math.max(0, (floor[at]! - SHADE_BASE) * 2 + 0.5));
      out[to + 2] = Math.min(255, Math.max(0, around.rise[at]! * 8 + 0.5));
      out[to + 3] = (sunny ? sunny[at]! : around.sky[at]!) * 255 + 0.5;
    }
  return { shade, around: out };
}
