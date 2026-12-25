// The rules of a house outside the ksar: which of its walls are seen, where their bays begin, what stands on its roof. Only the
// outlines are known. The rest follows the videos of the main roads, so every house of these quarters is an approximation.

import { chanceOf, seedOf } from "../../../core/chance.ts";
import { AIR, ROAD, type Quarter } from "../../../core/houses.ts";
import {
  areaOf,
  centreOf,
  cornersOf,
  distance,
  inset,
  nearestOn,
  type Point,
} from "../../../core/shapes.ts";
import { stairOn, type Design } from "../ksar/rules.ts";
import { BAY, holeAt, SIDE, VARIANTS, type Side } from "./bays.ts";
import { lookOf, type Look } from "./looks.ts";

export interface Wall {
  a: Point;
  b: Point;
  long: number;
  /** Where it begins to be seen: at the ground, or over the roof of a neighbour. */
  low: number;
  /** It rises over a neighbour, or is too short for a window. */
  blank: boolean;
  side: Side;
  bays: number;
  /** The number of its first bay. */
  first: number;
}

export interface Plan extends Look {
  walls: Wall[];
  variant: number;
  storey: number;
  /** So far its upper floors stand out over the road, on the wall of this number. */
  jetty?: { wall: number; out: number } | undefined;
  stair?: Design["stair"];
  /** Pillars for a storey that was never built. */
  unfinished: boolean;
}

export function planOf(house: Quarter, all: readonly Quarter[]): Plan {
  const { ring, floor, roof, levels, kind } = house;
  const chance = chanceOf(seedOf(...centreOf(ring), 13));
  const variant = Math.floor(chance() * VARIANTS.length);
  const walls = wallsOf(house, all);
  // The wall with the door is the longest one on a street.
  const fronts = walls
    .map((wall, i) => ({ wall, i }))
    .filter(({ wall }) => !wall.blank && (wall.side === SIDE.street || wall.side === SIDE.road))
    .sort((p, q) => q.wall.side - p.wall.side || q.wall.long - p.wall.long);
  for (const { wall, i } of fronts) wall.first = beginOf(wall, variant, i === fronts[0]!.i);

  const [stands, out, stairs, columns] = [chance(), chance(), chance(), chance()] as const;
  const main = fronts[0];
  const area = areaOf(ring);
  const jetty =
    kind === "house" && main && main.wall.side === SIDE.road && levels > 1 && stands < 0.4
      ? { wall: main.i, out: 0.55 + 0.4 * out }
      : undefined;
  const terrace = inset(cornersOf(ring), 0.24);
  const stair =
    kind === "house" && terrace && area > 40 && stairs < (levels > 1 ? 0.62 : 0.3)
      ? stairOn(terrace, roof, chance)
      : undefined;
  return {
    ...lookOf(house),
    walls,
    variant,
    storey: (roof - floor) / levels,
    jetty,
    stair,
    unfinished: kind === "house" && levels < 4 && area > 50 && columns < 0.13,
  };
}

/** A beginning with which a wall gets what it needs: the front of a house one door, other walls on a street none or one. */
function beginOf({ a, bays, side }: Wall, variant: number, isMain: boolean): number {
  const start = first(a);
  for (let i = 0; i < 64; i++) {
    const begin = (start + i) % 64;
    let [doors, gates] = [0, 0];
    for (let k = 0; k < bays; k++) {
      const kind = holeAt(begin + k, 0, side, variant)?.kind;
      if (kind === "door") doors++;
      if (kind === "gate" || kind === "shop") gates++;
    }
    const most = Math.ceil(bays / 5);
    if (!isMain ? doors + gates <= most : doors <= most && (doors > 0 || (bays < 2 && gates > 0)))
      return begin;
  }
  return start;
}

/** A number from 0 to 63 for a place. */
const first = ([x, z]: Point) => Math.abs(Math.round(x * 7 + z * 13)) % 64;

/** What can be seen of the walls. Pieces on one line that look at the same thing are one wall. */
function wallsOf({ ring, beside, foot, top, kind }: Quarter, all: readonly Quarter[]): Wall[] {
  const walls: Wall[] = [];
  const pieces = ring.map((a, i) => {
    const b = ring[(i + 1) % ring.length]!;
    const other = beside[i]!;
    const over = other >= 0;
    return {
      a,
      b,
      low: over ? Math.max(foot, all[other]!.top) : foot,
      over,
      side: over || other === AIR ? SIDE.back : other === ROAD ? SIDE.road : SIDE.street,
    };
  });
  // Begin where a wall begins, not in the middle of one.
  const start = pieces.findIndex(
    ({ a, b }, i) => nearestOn(a, pieces.at(i - 1)!.a, b).far > 0.05 || pieces.at(i - 1)!.over,
  );
  for (const { a, b, low, over, side } of [...pieces.slice(start), ...pieces.slice(0, start)]) {
    if (top - low < 0.05 || distance(a, b) < 0.02) continue;
    const last = walls.at(-1);
    const goesOn =
      last?.b === a &&
      last.blank === over &&
      last.side === side &&
      Math.abs(last.low - low) < 0.01 &&
      nearestOn(a, last.a, b).far < 0.05;
    if (goesOn) last.b = b;
    else walls.push({ a, b, low, blank: over, side, long: 0, bays: 1, first: 0 });
  }
  return walls.map((wall) => {
    const long = distance(wall.a, wall.b);
    return {
      ...wall,
      long,
      blank: wall.blank || long < 1.6,
      side: kind === "hall" && !wall.blank ? SIDE.hall : wall.side,
      bays: Math.max(1, Math.round(long / BAY)),
      first: first(wall.a),
    };
  });
}
