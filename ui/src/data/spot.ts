// What is known about the ground of one building, for whoever wants to make a model of it.

import type { Ground } from "../core/ground.ts";
import { ROAD, STREET, type House } from "../core/houses.ts";
import { areaOf, boxOf, centreOf, distance, inside, type Point } from "../core/shapes.ts";
import { BUILDINGS_LIMITS } from "./contribution.ts";
import type { Sites } from "../core/sites.ts";
import type { Landmark } from "./schemas.ts";

/** What stands beside one side of a house. */
export type Beside = "street" | "neighbour" | "open";
export interface Part {
  /** What it is, in the words of the database. */
  what?: string;
  /** In metres of the town. */
  ring: Point[];
  beside?: Beside[];
  /** Only for several buildings together: which one it belongs to, from 0, and what is known about that one. */
  of?: number;
  high?: number;
  levels?: number;
  sure?: boolean;
}
export interface Spot {
  landmark?: string;
  /** Its middle, and the origin of a model. Metres of the town, whole tenths. */
  at: Point;
  /** Empty when no building is known there. */
  parts: Part[];
  /** Metres from the ground in the middle to the top, and floors, as the town has them today. */
  high?: number;
  levels?: number;
  /** The outline is that of a real house, and not worked out by rule. */
  sure?: boolean;
}

const tenth = ([x, z]: Point): Point => [Math.round(x * 10) / 10, Math.round(z * 10) / 10];
const middleOf = (rings: Point[][]): Point => {
  if (rings.length === 1) return tenth(centreOf(rings[0]!));
  const { x0, z0, x1, z1 } = boxOf(rings.flat());
  return tenth([(x0 + x1) / 2, (z0 + z1) / 2]);
};

/** A landmark whose place is known. Large land like the palm grove has no outline of a building. */
export function spotOfLandmark(one: Landmark, sites: Sites, ground: Ground): Spot | undefined {
  const parts = (one.shows === "land" ? [] : (sites[one.id] ?? [])).map(
    ({ what, shape }): Part => ({ what, ring: shape[0]! }),
  );
  if (parts.length === 0)
    return one.at && { landmark: one.id, at: tenth([one.at[0], one.at[2]]), parts };
  const at = middleOf(parts.map(({ ring }) => ring));
  return {
    landmark: one.id,
    at,
    parts,
    // A sign for something that is gone has no height that helps.
    ...(one.shows === "model" && one.top !== undefined && { high: one.top - ground.at(...at) }),
  };
}

export function spotOfHouse({ ring, beside, top, levels, sure }: House, ground: Ground): Spot {
  const at = middleOf([ring]);
  return {
    at,
    parts: [
      {
        ring,
        beside: beside.map((one) =>
          one >= 0 ? "neighbour" : one === STREET || one === ROAD ? "street" : "open",
        ),
      },
    ],
    high: top - ground.at(...at),
    levels,
    sure,
  };
}

export interface Known {
  landmarks: readonly Landmark[];
  sites: Sites;
  houses: readonly House[];
  ground: Ground;
}

/** What somebody means who points at the map: a landmark, a house, or only a place. `near` is how far beside a landmark still counts. */
export function spotAt(p: Point, { landmarks, sites, houses, ground }: Known, near: number): Spot {
  const sizeOf = (one: Landmark) => one.ground.reduce((sum, ring) => sum + areaOf(ring), 0);
  const stands = landmarks.filter(({ shows }) => shows === "model" || shows === "sign");
  // The smallest one, because the old minaret stands inside the ground of its mosque.
  const hit = stands
    .filter((one) => one.ground.some((ring) => inside(p, ring)))
    .sort((a, b) => sizeOf(a) - sizeOf(b))[0];
  const house = hit ? undefined : houses.find(({ ring }) => inside(p, ring));
  if (house) return spotOfHouse(house, ground);
  const far = (one: Landmark) => (one.at ? distance(p, [one.at[0], one.at[2]]) : Infinity);
  const one =
    hit ?? landmarks.filter((each) => far(each) < near).sort((a, b) => far(a) - far(b))[0];
  return (one && spotOfLandmark(one, sites, ground)) ?? { at: tenth(p), parts: [] };
}

/** Metres between two walls that still count as one, because outlines from different maps never meet exactly. */
const GAP = 0.6;
/** Metres that two buildings have to stand side by side. A corner alone is no shared wall. */
const SHARED = 0.5;

/** Whether two outlines have a piece of wall in common, or one stands inside the other, like a minaret in its mosque. */
export function shareWall(one: Point[], other: Point[]): boolean {
  const [a, b] = [boxOf(one), boxOf(other)];
  if (a.x0 > b.x1 + GAP || b.x0 > a.x1 + GAP || a.z0 > b.z1 + GAP || b.z0 > a.z1 + GAP)
    return false;
  if (inside(centreOf(one), other) || inside(centreOf(other), one)) return true;
  return one.some((p, i) => {
    const q = one[(i + 1) % one.length]!;
    return other.some((r, k) => together(p, q, r, other[(k + 1) % other.length]!) >= SHARED);
  });
}
/** Metres that two stretches run along each other. */
function together(p: Point, q: Point, r: Point, s: Point): number {
  const long = distance(p, q);
  if (long < SHARED || distance(r, s) < SHARED) return 0;
  const way = [(q[0] - p[0]) / long, (q[1] - p[1]) / long] as const;
  const seen = ([x, z]: Point) => {
    const [dx, dz] = [x - p[0], z - p[1]];
    return { along: dx * way[0] + dz * way[1], off: dz * way[0] - dx * way[1] };
  };
  const [from, to] = [seen(r), seen(s)].sort((a, b) => a.along - b.along) as [
    ReturnType<typeof seen>,
    ReturnType<typeof seen>,
  ];
  const [start, end] = [Math.max(0, from.along), Math.min(long, to.along)];
  if (end - start < SHARED) return 0;
  const offAt = (along: number) =>
    from.off + ((to.off - from.off) * (along - from.along)) / (to.along - from.along);
  return Math.abs(offAt(start)) < GAP && Math.abs(offAt(end)) < GAP ? end - start : 0;
}

const touch = (a: Spot, b: Spot) =>
  a.parts.some(({ ring }) => b.parts.some((part) => shareWall(ring, part.ring)));
export const isSame = (a: Spot, b: Spot) =>
  a.landmark === b.landmark && a.at[0] === b.at[0] && a.at[1] === b.at[1];

/** Why a building cannot join others: it touches none of them, or they would be too many or too long together. */
export type Refusal = "apart" | "many";
export function refusalOf(spots: readonly Spot[], next: Spot): Refusal | undefined {
  if (!spots.some((one) => touch(one, next))) return "apart";
  const { x0, z0, x1, z1 } = boxOf([...spots, next].flatMap(ringsIn));
  const long = Math.max(x1 - x0, z1 - z0);
  return spots.length >= BUILDINGS_LIMITS.count || long > BUILDINGS_LIMITS.long
    ? "many"
    : undefined;
}
const ringsIn = ({ parts }: Spot) => parts.flatMap(({ ring }) => ring);

/** The others without one of them. Whatever only it held together with the first of them goes, too. */
export function without(spots: readonly Spot[], gone: Spot): Spot[] {
  const left = spots.filter((one) => !isSame(one, gone));
  const kept = left.splice(0, 1);
  for (let i = 0; i < kept.length; i++)
    for (const one of left) if (!kept.includes(one) && touch(kept[i]!, one)) kept.push(one);
  return kept;
}

/** Every building that could join. */
export function joining(spots: readonly Spot[], { landmarks, sites, houses, ground }: Known) {
  if (!spots.some(({ parts }) => parts.length)) return [];
  const { x0, z0, x1, z1 } = boxOf(spots.flatMap(ringsIn));
  const isNear = (ring: Point[]) =>
    ring.some(
      ([x, z]) =>
        x > x0 - BUILDINGS_LIMITS.long &&
        x < x1 + BUILDINGS_LIMITS.long &&
        z > z0 - BUILDINGS_LIMITS.long &&
        z < z1 + BUILDINGS_LIMITS.long,
    );
  return [
    ...landmarks
      .filter(({ shows }) => shows === "model" || shows === "sign")
      .flatMap((one) => spotOfLandmark(one, sites, ground) ?? []),
    ...houses.filter(({ ring }) => isNear(ring)).map((one) => spotOfHouse(one, ground)),
  ].filter((one) => !spots.some((old) => isSame(old, one)) && !refusalOf(spots, one));
}

/** Several buildings as one place, with one origin for one model. */
export function joined(spots: readonly Spot[], ground: Ground): Spot | undefined {
  if (spots.length < 2) return spots[0];
  const at = middleOf(spots.flatMap(({ parts }) => parts.map(({ ring }) => ring)));
  const foot = ground.at(...at);
  return {
    at,
    parts: spots.flatMap(({ parts, high, levels, sure, at: own }, of) =>
      parts.map((part) => ({
        ...part,
        of,
        // On a slope each one stands on another height than the middle of them all.
        ...(high !== undefined && { high: high + ground.at(...own) - foot }),
        ...(levels !== undefined && { levels }),
        ...(sure !== undefined && { sure }),
      })),
    ),
  };
}

/** The number of the house that stands at a place somebody chose before, or "landmark" when that is one. */
export function houseOf(at: Point, town: Known): number | "landmark" | undefined {
  // The middle of a house with a corner cut out can lie in its neighbour.
  const exact = town.houses.findIndex(({ ring }) => {
    if (distance(ring[0]!, at) > BUILDINGS_LIMITS.long) return false;
    const [x, z] = middleOf([ring]);
    return x === at[0] && z === at[1];
  });
  if (exact >= 0) return exact;
  if (spotAt(at, town, 0).landmark) return "landmark";
  const around = town.houses.findIndex(({ ring }) => inside(at, ring));
  return around < 0 ? undefined : around;
}

/** A building that was chosen before, from what is kept about it. */
export function spotAgain(
  { landmark, at }: { landmark: string | null; at: Point },
  town: Known,
): Spot | undefined {
  const known = town.landmarks.find(({ id }) => id === landmark);
  if (known) return spotOfLandmark(known, town.sites, town.ground);
  const house = houseOf(at, town);
  return typeof house === "number"
    ? spotOfHouse(town.houses[house]!, town.ground)
    : spotAt(at, town, 0);
}
