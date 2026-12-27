// What is known about the ground of one building, for whoever wants to make a model of it.

import type { Ground } from "../core/ground.ts";
import { ROAD, STREET, type House } from "../core/houses.ts";
import { areaOf, boxOf, centreOf, distance, inside, type Point } from "../core/shapes.ts";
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
