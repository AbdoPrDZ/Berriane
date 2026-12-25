// Steps where an alley of the ksar is steep. No map and no photograph shows them there: they are an approximation.

import type { Ground } from "./ground.ts";
import { distance, inside, pointsOn, type Point } from "./shapes.ts";
import type { Street } from "./streets.ts";
import type { Floor } from "./walk.ts";

/** The usual height of one step. */
export const STEP_HIGH = 0.16;
/** Steeper than the first an alley gets steps. They go on as long as it is steeper than the second. */
const STEEP = 0.2;
const STILL = 0.15;
/** Shorter flights are left out: the ground there is as good. */
const SHORT = 2.5;
/** Wider streets are driven on, so they stay slopes. */
const NARROW = 4;
const EACH = 0.25;
/** Metres that a step reaches into the walls on both sides. */
const INTO = 0.3;

export interface Flight {
  street: string;
  /** The front edge of each step, from the lowest to the highest, and behind them the end of the last one. */
  edges: [left: Point, right: Point][];
  /** The height of each step at its left and at its right end. A street is seldom quite level across. */
  heights: [left: number, right: number][];
  /** The ground before the first step. */
  foot: number;
}

export function flightsOf(streets: readonly Street[], ground: Ground, ring: Point[]): Flight[] {
  return streets
    .filter(({ kind, width }) => kind === "alley" && width < NARROW)
    .flatMap((street) => flightsIn(street, ground, ring));
}

function flightsIn(street: Street, ground: Ground, ring: Point[]): Flight[] {
  const line = even(street.line);
  const heights = line.map((p) => ground.at(...p));
  const last = line.length - 1;
  const reach = Math.round(1 / EACH);
  const slope = line.map((_, i) => {
    const [a, b] = [Math.max(0, i - reach), Math.min(last, i + reach)];
    return (heights[b]! - heights[a]!) / Math.max(EACH, (b - a) * EACH);
  });
  const flights: Flight[] = [];
  for (let i = 0; i <= last; i++) {
    if (Math.abs(slope[i]!) < STEEP || !inside(line[i]!, ring)) continue;
    const up = Math.sign(slope[i]!);
    let [from, to] = [i, i];
    while (from > 0 && slope[from - 1]! * up > STILL) from--;
    while (to < last && slope[to + 1]! * up > STILL) to++;
    i = to;
    if ((to - from) * EACH < SHORT) continue;
    const part = Array.from({ length: to - from + 1 }, (_, k) => from + k);
    if (up < 0) part.reverse();
    flights.push(
      flight(
        street,
        ground,
        part.map((k) => line[k]!),
        part.map((k) => heights[k]!),
      ),
    );
  }
  return flights;
}

/** Steps of the same height on a line that goes up. */
function flight(street: Street, ground: Ground, line: Point[], along: number[]): Flight {
  const foot = along[0]!;
  const rise = along.at(-1)! - foot;
  const count = Math.max(1, Math.round(rise / STEP_HIGH));
  const half = street.width / 2 + INTO;
  /** The line is passed on in small pieces, and the ground rises along it nearly everywhere. */
  const placeOf = (height: number) => {
    let i = along.findIndex((h) => h >= height - 1e-6);
    if (i < 0) i = along.length - 1;
    if (i === 0) return line[0]!;
    const [a, b] = [along[i - 1]!, along[i]!];
    const t = b > a ? (height - a) / (b - a) : 1;
    const [p, q] = [line[i - 1]!, line[i]!];
    return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t] as Point;
  };
  const places = Array.from({ length: count + 1 }, (_, k) => placeOf(foot + (rise * k) / count));
  places[count] = line.at(-1)!;
  const way = (k: number): Point => {
    const [a, b] = [places[Math.max(0, k - 1)]!, places[Math.min(count, k + 1)]!];
    const long = distance(a, b) || 1;
    return [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
  };
  const edges = places.map((p, k): [Point, Point] => {
    const [x, z] = way(k);
    // Seen by somebody who goes up. On the map x points east and z south.
    return [
      [p[0] + z * half, p[1] - x * half],
      [p[0] - z * half, p[1] + x * half],
    ];
  });
  const heights = Array.from({ length: count }, (_, k): [number, number] => {
    const [left, right] = edges[k + 1]!;
    const at = (share: number) =>
      ground.at(left[0] + (right[0] - left[0]) * share, left[1] + (right[1] - left[1]) * share);
    const lean = Math.min(0.5, Math.max(-0.5, (at(0.9) - at(0.1)) / 0.8));
    const own = foot + (rise * (k + 1)) / count;
    // No ground may look through a step.
    const more = Math.max(0, ...[0.1, 0.3, 0.7, 0.9].map((s) => at(s) - own - lean * (s - 0.5)));
    const middle = own + Math.min(more, 0.06) + 0.015;
    return [middle - lean / 2, middle + lean / 2];
  });
  return { street: street.id, edges, heights, foot };
}

export const floorsOfFlights = (flights: readonly Flight[]): Floor[] =>
  flights.flatMap(({ edges, heights }) =>
    heights.map(([left, right], k) => {
      const [[a, b], [d, c]] = [edges[k]!, edges[k + 1]!];
      return { ring: [a, b, c, d], heights: [left, right, right, left] };
    }),
  );

/** Points at even distances on a line. */
function even(line: Point[]): Point[] {
  const all = pointsOn(line, EACH);
  const out: Point[] = [all[0]!];
  let left = EACH;
  for (let i = 1; i < all.length; i++) {
    let a = all[i - 1]!;
    const b = all[i]!;
    let long = distance(a, b);
    while (long >= left) {
      a = [a[0] + ((b[0] - a[0]) * left) / long, a[1] + ((b[1] - a[1]) * left) / long];
      out.push(a);
      long = distance(a, b);
      left = EACH;
    }
    left -= long;
  }
  return out;
}
