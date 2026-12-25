// Everything that stands in the way of a visitor: walls of houses, pillars, garden walls.

import type { House } from "./houses.ts";
import { boxOf, inside, nearestOn, type Point } from "./shapes.ts";

/** Something nobody can walk into: an outline, and the heights between which it stands in the way. */
export interface Barrier {
  ring: Point[];
  low: number;
  high: number;
}

/** The houses. Those with neighbours on all sides count too: nobody may be put inside of one, or fly through it. */
export const barriersOf = (houses: readonly House[]): Barrier[] =>
  houses.map(({ ring, foot, top }) => ({ ring, low: foot, high: top }));

const CELL = 4;
/** Longest way at once. Shorter than half a visitor is wide, so no wall is ever jumped over. */
const STEP = 0.1;

interface Side {
  a: Point;
  b: Point;
  of: Barrier;
}

/** Somebody who moves: how wide, and between which heights. */
export interface Body {
  radius: number;
  low: number;
  high: number;
  /** Whether thin things such as the trunks of palms and pillars do not count. They hide little from an eye. */
  seesPast?: boolean;
}
/** What is thinner than this on the map is thin, in metres. */
const THIN = 1.1;

export class Walls {
  private readonly sides = new Map<number, Side[]>();
  private readonly rings = new Map<number, Barrier[]>();
  private readonly thin = new Set<Barrier>();

  constructor(barriers: readonly Barrier[]) {
    for (const one of barriers) {
      const { ring } = one;
      const box = boxOf(ring);
      if (Math.max(box.x1 - box.x0, box.z1 - box.z0) < THIN) this.thin.add(one);
      eachCell(box.x0, box.z0, box.x1, box.z1, (key) => put(this.rings, key, one));
      ring.forEach((a, i) => {
        const b = ring[(i + 1) % ring.length]!;
        const [x0, x1] = a[0] < b[0] ? [a[0], b[0]] : [b[0], a[0]];
        const [z0, z1] = a[1] < b[1] ? [a[1], b[1]] : [b[1], a[1]];
        eachCell(x0, z0, x1, z1, (key) => put(this.sides, key, { a, b, of: one }));
      });
    }
  }

  /** Metres to the nearest wall, up to `reach`. */
  clear([x, z]: Point, { low, high, seesPast }: Omit<Body, "radius">, reach = 3): number {
    let least = reach;
    this.near(x, z, reach, low, high, (side) => {
      if (seesPast && this.thin.has(side.of)) return;
      least = Math.min(least, nearestOn([x, z], side.a, side.b).far);
    });
    return least;
  }

  /** What stands over a point of the map, up to which height. */
  over(p: Point): number {
    let top = -Infinity;
    for (const { ring, high } of this.rings.get(keyOf(cellOf(p[0]), cellOf(p[1]))) ?? [])
      if (high > top && inside(p, ring)) top = high;
    return top;
  }

  /** The lowest thing that hangs over a point of the map, higher than `from`: the room over a passage. */
  under(p: Point, from: number): number {
    let least = Infinity;
    for (const { ring, low } of this.rings.get(keyOf(cellOf(p[0]), cellOf(p[1]))) ?? [])
      if (low >= from && low < least && inside(p, ring)) least = low;
    return least;
  }

  /** Whether somebody fits there: not in a wall, and not inside of what is behind it. */
  isFree(p: Point, body: Body): boolean {
    if (this.clear(p, body, body.radius + 0.01) < body.radius) return false;
    const around = this.rings.get(keyOf(cellOf(p[0]), cellOf(p[1]))) ?? [];
    return !around.some(
      (one) =>
        one.low < body.high &&
        one.high > body.low &&
        !(body.seesPast && this.thin.has(one)) &&
        inside(p, one.ring),
    );
  }

  /** Goes from a free place towards another one, along the walls that are met. `goes` can forbid a step, for example over an edge. */
  slide(from: Point, to: Point, body: Body, goes: (from: Point, to: Point) => boolean): Point {
    let at = from;
    const parts = Math.ceil(Math.hypot(to[0] - from[0], to[1] - from[1]) / STEP);
    const [dx, dz] = [(to[0] - from[0]) / parts, (to[1] - from[1]) / parts];
    for (let i = 0; i < parts; i++) {
      const next = this.pushed([at[0] + dx, at[1] + dz], body);
      // At the end of two walls that meet, or before an edge, somebody stops.
      if (next && goes(at, next)) at = next;
      else {
        // Perhaps one can go on along the map in one of its directions.
        const other = [[at[0] + dx, at[1]] as Point, [at[0], at[1] + dz] as Point]
          .map((p) => this.pushed(p, body))
          .find((p) => p && goes(at, p));
        if (!other) break;
        at = other;
      }
    }
    return at;
  }

  /** The nearest place beside the walls, or nothing when there is none. */
  private pushed(p: Point, { radius, low, high }: Body): Point | undefined {
    let [x, z] = p;
    for (let round = 0; round < 5; round++) {
      let least = radius;
      let by: Point | undefined;
      this.near(x, z, radius, low, high, ({ a, b }) => {
        const { at, far } = nearestOn([x, z], a, b);
        if (far < least && far > 1e-6) [least, by] = [far, at];
      });
      if (!by) return [x, z];
      const share = (radius + 1e-4) / least;
      [x, z] = [by[0] + (x - by[0]) * share, by[1] + (z - by[1]) * share];
    }
    return undefined;
  }

  private near(
    x: number,
    z: number,
    reach: number,
    low: number,
    high: number,
    visit: (side: Side) => void,
  ) {
    eachCell(x - reach, z - reach, x + reach, z + reach, (key) => {
      for (const side of this.sides.get(key) ?? [])
        if (side.of.low < high && side.of.high > low) visit(side);
    });
  }
}

const cellOf = (value: number) => Math.floor(value / CELL);
const keyOf = (i: number, j: number) => (i + 8192) * 16384 + j + 8192;

function eachCell(x0: number, z0: number, x1: number, z1: number, visit: (key: number) => void) {
  for (let i = cellOf(x0); i <= cellOf(x1); i++)
    for (let j = cellOf(z0); j <= cellOf(z1); j++) visit(keyOf(i, j));
}

function put<T>(cells: Map<number, T[]>, key: number, one: T) {
  const list = cells.get(key);
  if (list) list.push(one);
  else cells.set(key, [one]);
}
