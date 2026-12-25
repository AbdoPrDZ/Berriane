// The houses of the ksar as the application gets them: outline, neighbours, heights and how sure they are.

import { pack, unpack } from "./pack.ts";
import type { Point } from "./shapes.ts";

export interface House {
  /** The outline, clockwise seen from above. Touching houses have the same corners. */
  ring: Point[];
  /** What lies behind the stretch from each corner to the next: a house, or one of the two below. */
  beside: number[];
  /** Metres above the sea: below the lowest ground, at the door, of the terrace, and of the edge of its parapet. */
  foot: number;
  floor: number;
  roof: number;
  top: number;
  levels: number;
  /** Its outline is that of a real house. Otherwise the plot was divided by rule. */
  sure: boolean;
}

/** Open air that nobody walks through: a garden, a slope, the back of a landmark. */
export const AIR = -1;
/** A street, a square or a passage. */
export const STREET = -2;
/** A road with traffic and shops. Only outside the ksar. */
export const ROAD = -3;

/** All lengths are stored in steps of 2 cm, heights from this one on. */
const UNIT = 0.02;
const LOWEST = 300;

const high = (value: number) => Math.round((value - LOWEST) / UNIT);
const metres = (value: number) => value * UNIT + LOWEST;

export function packHouses(houses: House[]): Uint8Array {
  return pack(
    { count: houses.length },
    {
      corners: Uint8Array.from(houses, ({ ring }) => ring.length),
      places: Int16Array.from(
        houses.flatMap(({ ring }) => ring.flat().map((v) => Math.round(v / UNIT))),
      ),
      beside: Int16Array.from(houses.flatMap(({ beside }) => beside)),
      heights: Uint16Array.from(
        houses.flatMap(({ foot, floor, roof, top }) => [foot, floor, roof, top].map(high)),
      ),
      levels: Uint8Array.from(houses, ({ levels }) => levels),
      sure: Uint8Array.from(houses, ({ sure }) => Number(sure)),
    },
  );
}

export function readHouses(file: Uint8Array): House[] {
  const { about, arrays } = unpack<{ count: number }>(file);
  const { corners, places, beside, heights, levels, sure } = arrays as Record<string, Int16Array>;
  let at = 0;
  return Array.from({ length: about.count }, (_, i) => {
    const start = at;
    at += corners![i]!;
    const [foot, floor, roof, top] = [0, 1, 2, 3].map((k) => metres(heights![i * 4 + k]!)) as [
      number,
      number,
      number,
      number,
    ];
    return {
      ring: Array.from({ length: corners![i]! }, (_, k): Point => [
        places![(start + k) * 2]! * UNIT,
        places![(start + k) * 2 + 1]! * UNIT,
      ]),
      beside: Array.from(beside!.subarray(start, at)),
      foot,
      floor,
      roof,
      top,
      levels: levels![i]!,
      sure: sure![i] === 1,
    };
  });
}

/** A house outside the ksar. */
export interface Quarter extends House {
  /** A hall is one large building: a school, a mosque without a name, a workshop. */
  kind: "house" | "hall";
  /** How much of it is drawn: a front with doors, windows and shops, or a simple form. */
  zone: "fronts" | "simple";
}

/** The town is wider than 16 bits of these steps, so each corner is stored as a step from the one before it. */
export function packQuarters(houses: Quarter[]): Uint8Array {
  const steps = (value: number) => Math.round(value / UNIT);
  let last = [0, 0];
  const starts: number[] = [];
  const places: number[] = [];
  for (const { ring } of houses)
    ring.forEach((p, k) => {
      const at = p.map(steps);
      const step = [at[0]! - last[0]!, at[1]! - last[1]!];
      if (k) places.push(...step);
      else starts.push(...step);
      last = at;
    });
  return pack(
    { count: houses.length },
    {
      starts: Int32Array.from(starts),
      corners: Uint8Array.from(houses, ({ ring }) => ring.length),
      places: Int16Array.from(places),
      // Neighbours mostly come right before or after a house.
      beside: Int16Array.from(
        houses.flatMap(({ beside }, i) => beside.map((one) => (one < 0 ? one : near(one, i)))),
      ),
      heights: Uint16Array.from(
        houses.flatMap(({ foot, floor, roof, top }) => [foot, floor, roof, top].map(high)),
      ),
      levels: Uint8Array.from(houses, ({ levels }) => levels),
      marks: Uint8Array.from(
        houses,
        ({ sure, kind, zone }) =>
          Number(sure) + 2 * Number(kind === "hall") + 4 * Number(zone === "fronts"),
      ),
    },
  );
}

/** A neighbour as a small number from 0 on: before the house odd, behind it even. */
const near = (one: number, own: number) => (one > own ? (one - own) * 2 : (own - one) * 2 - 1);
const far = (step: number, own: number) => (step % 2 ? own - (step + 1) / 2 : own + step / 2);

export function readQuarters(file: Uint8Array): Quarter[] {
  const { about, arrays } = unpack<{ count: number }>(file);
  const { starts, corners, places, beside, heights, levels, marks } = arrays as Record<
    string,
    Int32Array
  >;
  const last = [0, 0] as Point;
  let [place, edge] = [0, 0];
  return Array.from({ length: about.count }, (_, i) => {
    const count = corners![i]!;
    const ring = Array.from({ length: count }, (_, k): Point => {
      last[0] += k ? places![place++]! : starts![i * 2]!;
      last[1] += k ? places![place++]! : starts![i * 2 + 1]!;
      return [last[0] * UNIT, last[1] * UNIT];
    });
    const [foot, floor, roof, top] = [0, 1, 2, 3].map((k) => metres(heights![i * 4 + k]!)) as [
      number,
      number,
      number,
      number,
    ];
    return {
      ring,
      beside: Array.from({ length: count }, () => {
        const one = beside![edge++]!;
        return one < 0 ? one : far(one, i);
      }),
      foot,
      floor,
      roof,
      top,
      levels: levels![i]!,
      sure: (marks![i]! & 1) > 0,
      kind: marks![i]! & 2 ? "hall" : "house",
      zone: marks![i]! & 4 ? "fronts" : "simple",
    };
  });
}
