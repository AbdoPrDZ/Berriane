// The streets: middle lines from the map and from the official plan, widths from the gaps between the houses.

import {
  boxOf,
  distance,
  inside,
  meets,
  pointsOn,
  simplify,
  type Point,
} from "../../ui/src/core/shapes.ts";
import type { Street, StreetKind } from "../../ui/src/core/streets.ts";
import type { Corrections } from "../../ui/src/data/schemas.ts";
import type { readOsm } from "./sources.ts";

const KINDS: Record<string, StreetKind> = {
  trunk: "main",
  trunk_link: "main",
  primary: "main",
  primary_link: "main",
  tertiary: "road",
  tertiary_link: "road",
  unclassified: "road",
  residential: "street",
  service: "street",
  pedestrian: "alley",
  path: "track",
  track: "track",
};
/** Usual width, least and most, in metres. A road with two directions on two lines has half of it on each. */
const WIDTHS: Record<StreetKind, [usual: number, least: number, most: number]> = {
  main: [8, 7, 10],
  road: [7, 5, 10],
  street: [5.5, 3, 9],
  alley: [2.6, 1.4, 5],
  track: [3, 2, 4],
};

const REACH = 4050;

/** The streets of the map with the corrections, still without measured widths. */
export function readStreets(
  osm: ReturnType<typeof readOsm>,
  corrections: Corrections,
  ksar: Point[],
) {
  const gone = new Set(corrections.streets.remove.map(({ way }) => way));
  const paved = new Set(corrections.streets.paved.map(({ way }) => way));
  const streets: Street[] = [];
  for (const way of osm.ways) {
    const kind = KINDS[way.tags?.highway ?? ""];
    if (!kind || gone.has(way.id)) continue;
    // Outside the study area only the main road matters.
    const whole = osm.lineOf(way).filter(([x, z]) => Math.max(Math.abs(x), Math.abs(z)) < REACH);
    const cut = corrections.streets.cut.find((one) => one.way === way.id);
    const far = cut ? whole.map((p) => distance(p, cut.after)) : [];
    const line = cut ? whole.slice(0, far.indexOf(Math.min(...far)) + 1) : whole;
    if (line.length < 2) continue;
    // Inside the ksar a "residential" street is an alley like the others.
    const middle = line[Math.floor(line.length / 2)]!;
    const narrow = kind === "street" && inside(middle, ksar);
    const name = way.tags?.["name:fr"] ?? way.tags?.name;
    streets.push({
      id: `osm/${way.id}`,
      kind: narrow ? "alley" : kind,
      width: WIDTHS[narrow ? "alley" : kind][0],
      line: simplify(line, 0.15),
      measured: false,
      source: "osm",
      confidence: "sure",
      ...(name ? { name } : {}),
      ...(paved.has(way.id) ? { paved: true } : {}),
    });
  }
  corrections.streets.add.forEach(({ line, kind, width, paved, source, confidence }, i) =>
    streets.push({
      id: `added/${i + 1}`,
      kind,
      width: width ?? WIDTHS[kind][0],
      line,
      measured: width !== undefined,
      source,
      confidence,
      ...(paved ? { paved } : {}),
    }),
  );
  return joined(streets);
}

/** An added alley ends exactly on the street it meets, so nobody finds a gap there. */
function joined(streets: Street[]): Street[] {
  for (const street of streets) {
    if (!street.id.startsWith("added/")) continue;
    for (const [end, next] of [
      [0, 1],
      [street.line.length - 1, street.line.length - 2],
    ] as const) {
      const p = street.line[end]!;
      let best: Point | undefined;
      let least = 6;
      for (const other of streets) {
        if (other === street) continue;
        const box = boxOf(other.line);
        if (p[0] < box.x0 - 6 || p[0] > box.x1 + 6 || p[1] < box.z0 - 6 || p[1] > box.z1 + 6)
          continue;
        for (const at of pointsOn(other.line, 0.5)) {
          const far = distance(p, at);
          if (far < least) [least, best] = [far, at];
        }
      }
      if (best && distance(best, street.line[next]!) > 2) street.line[end] = best;
    }
  }
  return streets;
}

/** Measures how far the houses stand apart along each street. */
export function measureWidths(streets: Street[], outlines: Point[][]) {
  const CELL = 40;
  const cells = new Map<string, Point[][]>();
  for (const ring of outlines) {
    const box = boxOf(ring);
    for (let x = Math.floor(box.x0 / CELL); x <= box.x1 / CELL; x++)
      for (let z = Math.floor(box.z0 / CELL); z <= box.z1 / CELL; z++) {
        const key = `${x},${z}`;
        cells.set(key, [...(cells.get(key) ?? []), ring]);
      }
  }
  const free = (from: Point, way: Point) => {
    let least = Infinity;
    const x = Math.floor(from[0] / CELL);
    const z = Math.floor(from[1] / CELL);
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++)
        for (const ring of cells.get(`${x + i},${z + j}`) ?? [])
          for (let k = 0; k < ring.length; k++) {
            const far = meets(from, way, ring[k]!, ring[(k + 1) % ring.length]!);
            if (far !== undefined && far < least) least = far;
          }
    return least;
  };
  for (const street of streets) {
    if (street.measured) continue;
    const [, least, most] = WIDTHS[street.kind];
    const gaps: number[] = [];
    for (let i = 1; i < street.line.length; i++) {
      const [a, b] = [street.line[i - 1]!, street.line[i]!];
      const long = distance(a, b);
      const side: Point = [-(b[1] - a[1]) / long, (b[0] - a[0]) / long];
      for (let at = 2; at < long - 2; at += 4) {
        const p: Point = [a[0] + ((b[0] - a[0]) * at) / long, a[1] + ((b[1] - a[1]) * at) / long];
        const gap = free(p, side) + free(p, [-side[0], -side[1]]);
        // A wide gap is a square, a garden or a house without an outline.
        if (gap < most * 1.8) gaps.push(gap);
      }
    }
    if (gaps.length < 4) continue;
    gaps.sort((a, b) => a - b);
    // Outlines are a little too large or too small, so the middle value decides.
    const middle = gaps[Math.floor(gaps.length / 2)]!;
    // An outline that reaches over the street says nothing about it.
    if (middle < least * 0.7) continue;
    street.width = Number(Math.min(most, Math.max(least, middle)).toFixed(1));
    street.measured = true;
  }
}
