// The houses outside the ksar. The found outlines are only pieces of the rows that stand there: whole houses are missing between
// them. So the ground of a row is put together from its outlines, and divided into plots along the walls that are known.

import {
  areaOf,
  boxOf,
  centreOf,
  distance,
  inside,
  pointsOn,
  signedArea,
  simplifyRing,
  type Box,
  type Point,
} from "../../ui/src/core/shapes.ts";
import type { Quarter } from "../../ui/src/core/houses.ts";
import type { Street, StreetMap } from "../../ui/src/core/streets.ts";
import type { QuarterRules } from "../../ui/src/data/schemas.ts";
import { areaOfShapes, common, cut, grow, join, streetGround, type Shape } from "./blocks.ts";
import {
  boxAround,
  divide,
  isReal,
  isSmall,
  realsOf,
  weave,
  withoutSlivers,
  type Plot,
  type Sizes,
} from "./plots.ts";
import { Raster } from "./raster.ts";
import { moved } from "./sources.ts";

/** Plots of the new quarters, in square metres. Read off the aerial view: 8 to 10 m on the street, 14 to 20 m deep. */
const NEW: Sizes = { usual: [100, 165], least: 55, single: [45, 330], deep: 260 };
/** Outlines up to this many metres apart belong to one row, and a row stands on the street if it is as near as `FRONT`. */
const GAP = 11;
const FRONT = 5;
/**
 * A block between streets is built up when outlines cover this share of it. There the gaps are houses that were not found, up
 * to a wider distance. Larger blocks may hold anything.
 */
const FULL = { share: 0.3, most: 9000, gap: 21 };
/** Square metres. Smaller outlines are sheds, cars or shadows. */
const TINY = 14;
/** Yards inside a row that are smaller than this belong to the houses around them. */
const YARD = 70;

/** What became of an outline of the map. */
export const FATES = {
  house: "It is one house, or a part of one",
  row: "Its ground is divided into several houses",
  hall: "Drawn whole, as one large building",
  ksar: "Used for the plots of the ksar",
  landmark: "A landmark stands there",
  street: "It lies on a street",
  double: "Another outline covers it",
  small: "Smaller than a room",
  bed: "It lies in a wadi bed",
  open: "Open ground, by the list in data/quarters.json",
  sliver: "What the streets leave of it is too narrow for a house",
} as const;
export type Fate = keyof typeof FATES;

export interface QuarterPlot extends Plot {
  kind: "house" | "hall";
}

/** How much of a house is drawn, by the place where it stands. `landmarks` are their grounds. */
export function zoneRule(rules: QuarterRules["zones"], landmarks: Point[][]) {
  const middles = landmarks.map(centreOf);
  return (at: Point): Quarter["zone"] => {
    const change = rules.changes.findLast((one) => distance(at, one.at) < one.within);
    if (change) return change.zone;
    return Math.hypot(...at) < rules.aroundKsar ||
      middles.some((middle) => distance(at, middle) < rules.aroundLandmark)
      ? "fronts"
      : "simple";
  };
}

const box = (ring: Point[], by = 0): Box => {
  const { x0, z0, x1, z1 } = boxOf(ring);
  return { x0: x0 - by, z0: z0 - by, x1: x1 + by, z1: z1 + by };
};
const meet = (a: Box, b: Box) => a.x0 < b.x1 && a.x1 > b.x0 && a.z0 < b.z1 && a.z1 > b.z0;

/** Finds things by place. */
class Cells<T> {
  private readonly cells = new Map<string, T[]>();
  private readonly side: number;
  constructor(side: number) {
    this.side = side;
  }
  private each({ x0, z0, x1, z1 }: Box, visit: (key: string) => void) {
    for (let i = Math.floor(x0 / this.side); i <= Math.floor(x1 / this.side); i++)
      for (let j = Math.floor(z0 / this.side); j <= Math.floor(z1 / this.side); j++)
        visit(`${i},${j}`);
  }
  add(where: Box, one: T) {
    this.each(where, (key) => {
      const list = this.cells.get(key);
      if (list) list.push(one);
      else this.cells.set(key, [one]);
    });
  }
  near(where: Box): T[] {
    const found = new Set<T>();
    this.each(where, (key) => this.cells.get(key)?.forEach((one) => found.add(one)));
    return [...found];
  }
}

/**
 * How far the outlines have to be moved at each place. The picture they were found in leans a little differently from hill to
 * hill, so every part of the town gets its own shift, close to that of the whole town.
 */
export function localShift(outlines: Point[][], streets: Street[], whole: Point) {
  const CELL = 300;
  const cells = new Cells<Point[]>(CELL);
  for (const ring of outlines) cells.add(box(ring), ring);
  const spots = new Cells<Point>(CELL);
  for (const { line, kind } of streets)
    if (kind !== "track")
      for (const p of pointsOn(line, 3)) spots.add({ x0: p[0], z0: p[1], x1: p[0], z1: p[1] }, p);
  const SIDE = 32;
  const from = (-SIDE / 2) * CELL;
  const found = Array.from({ length: SIDE * SIDE }, (_, k) => {
    const [x, z] = [from + ((k % SIDE) + 0.5) * CELL, from + (Math.floor(k / SIDE) + 0.5) * CELL];
    const area = { x0: x - 260, z0: z - 260, x1: x + 260, z1: z + 260 };
    const own = spots
      .near(area)
      .filter(([a, b]) => a > area.x0 && a < area.x1 && b > area.z0 && b < area.z1);
    if (own.length < 150) return { shift: whole, weight: 0 };
    const plan = new Raster(area.x0 - 12, area.z0 - 12, area.x1 + 12, area.z1 + 12, 0.5);
    for (const ring of cells.near(area)) if (areaOf(ring) < 2000) plan.fill(ring, 1);
    let best = whole;
    let least = Infinity;
    for (let dx = -3; dx <= 3; dx += 0.5)
      for (let dz = -3; dz <= 3; dz += 0.5) {
        let hit = 0;
        for (const [a, b] of own) hit += plan.at(a - whole[0] - dx, b - whole[1] - dz);
        const cost = hit / own.length + 0.004 * Math.hypot(dx, dz);
        if (cost < least) [least, best] = [cost, [whole[0] + dx, whole[1] + dz]];
      }
    return { shift: best, weight: Math.min(1, own.length / 600) };
  });
  return ([x, z]: Point): Point => {
    const [u, v] = [(x - from) / CELL - 0.5, (z - from) / CELL - 0.5];
    let [sx, sz, sum] = [whole[0] * 0.1, whole[1] * 0.1, 0.1];
    // A soft mean over the cells around, so two neighbours never move apart.
    for (let j = Math.floor(v) - 1; j <= Math.floor(v) + 2; j++)
      for (let i = Math.floor(u) - 1; i <= Math.floor(u) + 2; i++) {
        if (i < 0 || j < 0 || i >= SIDE || j >= SIDE) continue;
        const { shift, weight } = found[j * SIDE + i]!;
        const w = weight * Math.exp(-((u - i) ** 2 + (v - j) ** 2) * 1.2);
        sx += shift[0] * w;
        sz += shift[1] * w;
        sum += w;
      }
    return [sx / sum, sz / sum];
  };
}

export interface QuarterInput {
  /** The outlines as they are in the file. */
  outlines: Point[][];
  shift: (p: Point) => Point;
  ksar: Point[];
  streets: Street[];
  map: StreetMap;
  /** Ground of the landmarks, with the yards between their parts. */
  landmarks: Point[][];
  /** Grounds of schools, mosques and offices. Buildings in them are halls, not rows of houses. */
  compounds: Point[][];
  wadis: { width: number; line: Point[] }[];
  /** Outlines that are one large building, or none at all, by their number in the file. */
  known: { whole: ReadonlySet<number>; open: (id: number, middle: Point) => boolean };
  /** Places in blocks that are built up everywhere. */
  full: Point[];
  /** Ground where no house stands. */
  bare: Point[][];
}

interface Found {
  id: number;
  ring: Point[];
  area: number;
  fate?: Fate;
}

export function makeQuarters(input: QuarterInput): { plots: QuarterPlot[]; fates: Fate[] } {
  const { outlines, shift, ksar, streets, map, landmarks, compounds, wadis, known, full, bare } =
    input;
  const all: Found[] = outlines.map((raw, id) => {
    const ring = moved(raw, shift(centreOf(raw)));
    const one: Found = { id, ring, area: areaOf(ring) };
    const middle = centreOf(ring);
    if (inside(middle, ksar) || inside(raw[0]!, ksar)) one.fate = "ksar";
    else if (known.open(id, middle)) one.fate = "open";
    else if (one.area < TINY) one.fate = "small";
    return one;
  });

  for (const one of all) {
    if (one.fate) continue;
    const near = landmarks.filter((site) => meet(box(site), box(one.ring))).map((site) => [site]);
    if (near.length && areaOfShapes(common([[one.ring]], near)) > one.area * 0.4)
      one.fate = "landmark";
  }

  // Larger ones first: what lies in them is a double.
  const cells = new Cells<Found>(60);
  for (const one of [...all].sort((a, b) => b.area - a.area)) {
    if (one.fate) continue;
    const own = box(one.ring);
    const near = cells.near(own).filter(({ ring }) => meet(box(ring), own));
    if (
      near.length &&
      areaOfShapes(
        common(
          [[one.ring]],
          near.map(({ ring }) => [ring]),
        ),
      ) >
        one.area * 0.6
    )
      one.fate = "double";
    else cells.add(own, one);
  }

  const bands = streetGround([
    ...streets,
    // The ring road and what lies in it belongs to the ksar.
    { line: [...ksar, ksar[0]!], width: 5 },
  ]);
  const roads = new Cells<Shape>(120);
  // One shape with many holes would be slow, so the ground of the streets is kept in pieces.
  for (const piece of inPieces(bands, 120)) roads.add(box(piece[0]!), piece);
  const beds = streetGround(wadis);
  const free = (shapes: Shape[]) => {
    if (!shapes.length) return [];
    const own = boxOf(shapes.flatMap(([ring]) => ring!));
    const away = [
      ...roads.near(own),
      ...beds.filter(([ring]) => meet(box(ring!), own)),
      ...bare.filter((ring) => meet(box(ring), own)).map((ring): Shape => [ring]),
    ];
    return cut(shapes, away);
  };
  for (const one of all) {
    if (one.fate) continue;
    const left = areaOfShapes(free([[one.ring]]));
    if (left < Math.max(TINY, one.area * 0.35))
      one.fate = wadis.some(({ line, width }) =>
        pointsOn(line, 4).some((p) => distance(p, centreOf(one.ring)) < width / 2 + 3),
      )
        ? "bed"
        : "street";
  }

  const isOpen = (p: Point) => map.clear(p, 14) < FRONT + 1;
  const plots: QuarterPlot[] = [];
  const add = (
    woven: Omit<Plot, "real">[],
    about: (ring: Point[]) => Pick<QuarterPlot, "real" | "kind">,
  ) => {
    const first = plots.length;
    for (const { ring, beside, open } of woven)
      plots.push({
        ring,
        beside: beside.map((one) => (one < 0 ? one : one + first)),
        open,
        ...about(ring),
      });
  };
  const isHall = (one: Found) =>
    known.whole.has(one.id) || compounds.some((ground) => inside(centreOf(one.ring), ground));
  const halls = all.filter((one) => !one.fate && isHall(one)).sort((a, b) => b.area - a.area);
  const taken: Shape[] = [];
  for (const one of halls) {
    // The outlines of two halls may overlap, their walls may not.
    const own = squared(one.ring);
    const others = taken.filter(([ring]) => meet(box(ring!), box(own)));
    const [shape] = cut(free([[own]]), others).sort(
      (a, b) => areaOfShapes([b]) - areaOfShapes([a]),
    );
    if (!shape) continue;
    one.fate = "hall";
    taken.push([shape[0]!]);
    add(weave([shape[0]!], isOpen), () => ({ real: true, kind: "hall" }));
  }

  const rows = all.filter((one) => !one.fate);
  const ground = rowsOf(
    rows.map(({ ring }) => ring),
    bands.flatMap(([, ...holes]) => holes),
    full,
  );
  const grounds = new Cells<Point[]>(60);
  for (const ring of [...landmarks, ...taken.map(([ring]) => ring!)]) grounds.add(box(ring), ring);
  const reals = new Cells<ReturnType<typeof realsOf>[number]>(60);
  for (const real of realsOf(
    rows.map(({ ring }) => ring),
    NEW,
  ))
    reals.add(real.box, real);
  for (const row of ground) {
    const own = box(row[0]!, FRONT);
    const beside = grounds.near(own).map((ring): Shape => [ring]);
    const near = reals.near(own).filter((real) => meet(real.box, own));
    // A row stands on the street, also where its outline ends a little behind it.
    const road = roads.near(own);
    const filled = closed([row, ...clipped(road, own)], FRONT);
    const whole = cut(free(common(filled, [[corners(own)]])), beside);
    const parts: Shape[] = [];
    // Thin spikes between two streets are no ground for a house.
    for (const part of common(grow(grow(whole, -1.6), 1.6), whole)) {
      const [outer, ...holes] = part.map((ring) => simplifyRing(ring, 0.4));
      if (!outer || !areaOfShapes(common([row], [[outer]]))) continue;
      // A small yard is left out, but not when a hall stands in it.
      const yards = holes.filter(
        (hole) => areaOf(hole) > YARD || beside.some(([ring]) => inside(centreOf(ring!), hole)),
      );
      divide([outer, ...yards], near, isOpen, parts, NEW);
    }
    const kept = withoutSlivers(parts, isSmall(TINY + 6))
      .flatMap(opened)
      .map(([ring]) => ring!);
    add(weave(kept, isOpen), (ring) => ({ real: isReal([ring], near), kind: "house" }));
  }

  for (const plot of plots) if (!plot.open.includes(true)) openFront(plot, map);

  // What became of the rest: covered by one plot, by several, or by none.
  const built = new Cells<Point[]>(60);
  for (const { ring } of plots) built.add(box(ring), ring);
  for (const one of rows) {
    const own = box(one.ring);
    const shares = built
      .near(own)
      .filter((ring) => meet(box(ring), own))
      .map((ring) => areaOfShapes(common([[one.ring]], [[ring]])) / one.area);
    const covered = shares.reduce((sum, share) => sum + share, 0);
    one.fate = covered < 0.3 ? "sliver" : Math.max(...shares) > covered * 0.7 ? "house" : "row";
  }
  return { plots: sorted(plots), fates: all.map(({ fate }) => fate!) };
}

/** Metres along the side of the tiles in which the town is loaded and drawn. */
const TILE = 440;
/** Tile by tile, the nearest to the ksar first, so the file can be drawn from its beginning on. */
function sorted(plots: QuarterPlot[]): QuarterPlot[] {
  const order = plots.map(({ ring }, i) => {
    const [x, z] = centreOf(ring);
    const [u, v] = [Math.floor(x / TILE), Math.floor(z / TILE)];
    const [s, t] = [Math.floor((x / TILE - u) * 4), Math.floor((z / TILE - v) * 4)];
    return { i, key: [Math.hypot(u + 0.5, v + 0.5), u, v, t * 4 + s, z] };
  });
  order.sort((a, b) => {
    for (let k = 0; k < a.key.length; k++) if (a.key[k] !== b.key[k]) return a.key[k]! - b.key[k]!;
    return a.i - b.i;
  });
  const place = new Map(order.map(({ i }, k) => [i, k]));
  return order.map(({ i }) => {
    const plot = plots[i]!;
    return { ...plot, beside: plot.beside.map((one) => (one < 0 ? one : place.get(one)!)) };
  });
}

/** Many small streets are on no map. A house beside none has its front on its longest free side, rather towards a street. */
function openFront(plot: Plot, map: StreetMap) {
  const { ring, beside, open } = plot;
  const turn = signedArea(ring) > 0 ? 1 : -1;
  let best = -1;
  let most = 0;
  ring.forEach((a, i) => {
    if (beside[i] !== -1) return;
    const b = ring[(i + 1) % ring.length]!;
    const long = distance(a, b);
    const before: Point = [
      (a[0] + b[0]) / 2 + ((b[1] - a[1]) / long) * 12 * turn,
      (a[1] + b[1]) / 2 - ((b[0] - a[0]) / long) * 12 * turn,
    ];
    const worth = long * (1 + 8 / Math.max(4, map.clear(before, 40)));
    if (worth > most) [most, best] = [worth, i];
  });
  if (best >= 0) open[best] = true;
}

/** A plot is one ring. One that surrounds a hall is cut through the middle of the hall. */
function opened(shape: Shape): Shape[] {
  const [, hole] = shape;
  if (!hole) return [shape];
  const [x, z] = centreOf(hole);
  const { way } = boxAround(shape[0]!);
  const far = 500;
  const at = (u: number, v: number): Point => [
    x + way[0] * u - way[1] * v,
    z + way[1] * u + way[0] * v,
  ];
  return [1, -1]
    .flatMap((side) =>
      common([shape], [[[at(0, -far), at(far * side, -far), at(far * side, far), at(0, far)]]]),
    )
    .filter((part) => areaOfShapes([part]) > TINY)
    .flatMap(opened);
}

/** Joins outlines that stand close together, without the small gaps and yards between them. */
function rowsOf(rings: Point[][], blocks: Point[][], full: Point[]): Shape[] {
  const shapes = rings.map((ring): Shape => [ring]);
  const near = closed(shapes, GAP);
  const cells = new Cells<Point[]>(60);
  for (const ring of rings) cells.add(box(ring), ring);
  const more = blocks.flatMap((block) => {
    if (full.some((p) => inside(p, block))) return [[block]];
    const area = areaOf(block);
    if (area > FULL.most) return [];
    const own = cells.near(box(block)).map((ring): Shape => [ring]);
    if (!own.length) return [];
    const parts = common([[block]], own);
    if (areaOfShapes(parts) < area * FULL.share) return [];
    return common(closed(parts, FULL.gap), [[block]]);
  });
  return join([...near, ...more]).map(([outer, ...holes]) => [
    outer!,
    ...holes.filter((hole) => areaOf(hole) > YARD),
  ]);
}

/** Fills everything narrower than `gap`. */
const closed = (shapes: Shape[], gap: number) => grow(grow(shapes, gap / 2), -gap / 2);

const corners = ({ x0, z0, x1, z1 }: Box): Point[] => [
  [x0, z0],
  [x1, z0],
  [x1, z1],
  [x0, z1],
];
const clipped = (shapes: Shape[], to: Box) =>
  shapes.length ? common(shapes, [[corners(to)]]) : [];

/** Cuts large shapes along a net, so each piece only has to be looked at where it lies. */
function inPieces(shapes: Shape[], side: number): Shape[] {
  const { x0, z0, x1, z1 } = boxOf(shapes.flatMap(([ring]) => ring!));
  const strips: Shape[] = [];
  for (let x = Math.floor(x0 / side) * side; x < x1; x += side)
    strips.push(...common(shapes, [[corners({ x0: x, z0, x1: x + side, z1 })]]));
  return strips.flatMap((strip) => {
    const own = boxOf(strip[0]!);
    const pieces: Shape[] = [];
    for (let z = Math.floor(own.z0 / side) * side; z < own.z1; z += side)
      pieces.push(...common([strip], [[corners({ ...own, z0: z, z1: z + side })]]));
    return pieces;
  });
}

/** A large building with straight sides. */
const squared = (ring: Point[]) => {
  const tidy = simplifyRing(ring, 0.8);
  return signedArea(tidy) > 0 ? tidy : tidy.reverse();
};

/** The smallest shape without hollows around all points: the ground of a landmark with the yards between its parts. */
export function hullOf(points: Point[]): Point[] {
  const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const side = (list: Point[]) => {
    const out: Point[] = [];
    for (const p of list) {
      while (out.length > 1) {
        const [a, b] = [out.at(-2)!, out.at(-1)!];
        if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) > 0) break;
        out.pop();
      }
      out.push(p);
    }
    return out.slice(0, -1);
  };
  return [...side(sorted), ...side(sorted.reverse())];
}
