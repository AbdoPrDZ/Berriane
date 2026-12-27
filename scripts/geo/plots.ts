// Divides the blocks into plots, one for each house, and opens passages to those that no street reaches.

import { chanceOf, seedOf } from "../../ui/src/core/chance.ts";
import {
  areaOf,
  boxOf,
  centreOf,
  distance,
  inside,
  nearestOn,
  signedArea,
  simplifyRing,
  type Box,
  type Point,
} from "../../ui/src/core/shapes.ts";
import { areaOfShapes, common, cut, grow, isIn, join, streetGround, type Shape } from "./blocks.ts";
import { Raster } from "./raster.ts";

export interface Plot {
  /** The outline. Every stretch has one neighbour at the most. */
  ring: Point[];
  /** For each stretch: the plot behind it, or -1 for open air. */
  beside: number[];
  /** For each stretch: whether a street, a square or a passage runs along it. */
  open: boolean[];
  /** It follows the outline of one real house. */
  real: boolean;
}

export interface Passage {
  line: Point[];
  width: number;
}

/** Sizes in square metres. */
export interface Sizes {
  usual: readonly [number, number];
  /** The smallest part of a divided plot. */
  least: number;
  /** Outlines of this size are single houses. Larger ones join several. */
  single: readonly [number, number];
  /** A plot up to this size stays whole if one of its parts would have no street. */
  deep: number;
}
/** The usual plot of a ksar house has about 70 square metres. */
const KSAR: Sizes = { usual: [60, 92], least: 34, single: [30, 180], deep: 135 };
const PASSAGE = 1.6;
/** Metres. No house is narrower. */
const THIN = 1.9;
/** What a line costs that runs through a real house, what it gains along the wall of one, and a part without a street. */
const THROUGH = 2.5;
const ALONG = 2.2;
const LONELY = 3;

const meet = (a: Box, b: Box) => a.x0 < b.x1 && a.x1 > b.x0 && a.z0 < b.z1 && a.z1 > b.z0;

export interface Real {
  ring: Point[];
  box: Box;
  area: number;
  edges: { a: Point; b: Point; way: Point; long: number }[];
}

const edgesOf = (ring: Point[]) =>
  ring.map((a, i) => {
    const b = ring[(i + 1) % ring.length]!;
    const long = distance(a, b);
    return { a, b, long, way: [(b[0] - a[0]) / long, (b[1] - a[1]) / long] as Point };
  });

/** One side of a line. The area stays right even where the shape falls apart. */
function half(ring: Point[], at: Point, way: Point, side: 1 | -1): Point[] {
  const away = ([x, z]: Point) => ((x - at[0]) * -way[1] + (z - at[1]) * way[0]) * side;
  const out: Point[] = [];
  for (let i = 0; i < ring.length; i++) {
    const [p, q] = [ring[i]!, ring[(i + 1) % ring.length]!];
    const [a, b] = [away(p), away(q)];
    if (a >= 0) out.push(p);
    if (a >= 0 !== b >= 0) {
      const t = a / (a - b);
      out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
    }
  }
  return out;
}

const areaOfHalf = (shape: Shape, at: Point, way: Point, side: 1 | -1) =>
  Math.abs(shape.reduce((sum, ring) => sum + signedArea(half(ring, at, way, side)), 0));

/** How long a line runs inside a shape. */
function lengthIn(ring: Point[], at: Point, way: Point): number {
  const hits: number[] = [];
  for (let i = 0; i < ring.length; i++) {
    const [p, q] = [ring[i]!, ring[(i + 1) % ring.length]!];
    const a = (p[0] - at[0]) * -way[1] + (p[1] - at[1]) * way[0];
    const b = (q[0] - at[0]) * -way[1] + (q[1] - at[1]) * way[0];
    if (a >= 0 === b >= 0) continue;
    const t = a / (a - b);
    const [x, z] = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
    hits.push((x - at[0]) * way[0] + (z - at[1]) * way[1]);
  }
  hits.sort((a, b) => a - b);
  let sum = 0;
  for (let i = 0; i + 1 < hits.length; i += 2) sum += hits[i + 1]! - hits[i]!;
  return sum;
}

/** How often a line crosses the edge of a shape. */
const crossings = (ring: Point[], at: Point, way: Point) => {
  const left = ring.map(([x, z]) => (x - at[0]) * -way[1] + (z - at[1]) * way[0] >= 0);
  return left.filter((one, i) => one !== left.at(i - 1)).length;
};

/** The narrowest rectangle around a shape: its two directions and how far it reaches. */
export function boxAround(ring: Point[]) {
  let best = {
    cost: Infinity,
    way: [1, 0] as Point,
    along: [0, 0] as Point,
    across: [0, 0] as Point,
  };
  for (const { way, long } of edgesOf(ring)) {
    if (long < 2) continue;
    const u = ring.map(([x, z]) => x * way[0] + z * way[1]);
    const v = ring.map(([x, z]) => x * -way[1] + z * way[0]);
    const along: Point = [Math.min(...u), Math.max(...u)];
    const across: Point = [Math.min(...v), Math.max(...v)];
    // Long edges count more, so houses follow their street.
    const cost = (along[1] - along[0]) * (across[1] - across[0]) - long * 1.5;
    if (cost < best.cost) best = { cost, way, along, across };
  }
  return best;
}

const roundness = (ring: Point[]) => {
  const area = areaOf(ring);
  if (area < 1) return 4;
  const around = edgesOf(ring).reduce((sum, { long }) => sum + long, 0);
  return (around * around) / (16 * area) - 1;
};

/** How long the stretches of a ring are that lie on the edge of the block, where a street runs. */
const frontOf = (ring: Point[], isOpen: (p: Point) => boolean) =>
  edgesOf(ring).reduce((sum, { a, way, long }) => {
    const parts = Math.max(1, Math.round(long / 1.5));
    let open = 0;
    for (let k = 0; k < parts; k++) {
      const t = ((k + 0.5) * long) / parts;
      const p: Point = [a[0] + way[0] * t, a[1] + way[1] * t];
      if (
        isOpen([p[0] - way[1] * 0.7, p[1] + way[0] * 0.7]) ||
        isOpen([p[0] + way[1] * 0.7, p[1] - way[0] * 0.7])
      )
        open++;
    }
    return sum + (open / parts) * long;
  }, 0);

export function divide(
  shape: Shape,
  reals: Real[],
  isOpen: (p: Point) => boolean,
  done: Shape[],
  sizes: Sizes = KSAR,
): void {
  const outer = shape[0]!;
  const area = areaOfShapes([shape]);
  const middle = centreOf(outer);
  const chance = chanceOf(seedOf(Math.round(middle[0] * 10), Math.round(middle[1] * 10)));
  const { usual, least, single, deep } = sizes;
  const most = (usual[0] + (usual[1] - usual[0]) * chance()) * 1.32;
  const own = boxOf(outer);
  // The parts of a shape lie within it, so they only have to look at what is near the whole.
  const near = reals.filter(({ box }) => meet(box, own));
  if (shape.length === 1 && (area < most || (area < single[1] && isReal(shape, near)))) {
    done.push(shape);
    return;
  }

  const { way, along, across } = boxAround(outer);
  const other: Point = [-way[1], way[0]];
  const lines: { at: Point; way: Point }[] = [];
  const place = (u: number, v: number): Point => [
    way[0] * u + other[0] * v,
    way[1] * u + other[1] * v,
  ];
  const [long, wide] = [along[1] - along[0], across[1] - across[0]];
  for (const t of [0.5, 0.42, 0.58, 0.33, 0.67, 0.25, 0.75]) {
    lines.push({ at: place(along[0] + long * t, across[0]), way: other });
    if (wide > 12) lines.push({ at: place(along[0], across[0] + wide * t), way });
  }
  if (shape.length > 1) lines.push({ at: centreOf(shape[1]!), way: other });
  for (const { edges } of near)
    for (const edge of edges)
      if (edge.long > 4 && inside(edge.a, outer) && inside(edge.b, outer))
        lines.push({ at: edge.a, way: edge.way });

  let best: { cost: number; at: Point; way: Point; lonely: boolean } | undefined;
  for (const line of lines) {
    const small = Math.min(
      areaOfHalf(shape, line.at, line.way, 1),
      areaOfHalf(shape, line.at, line.way, -1),
    );
    if (small < least) continue;
    const run = lengthIn(outer, line.at, line.way);
    if (run < 1) continue;
    let through = 0;
    let beside = 0;
    for (const { ring, edges } of near) {
      // Moved a little to both sides: a line along a wall runs through the house on one side only.
      const n: Point = [-line.way[1] * 0.6, line.way[0] * 0.6];
      through += Math.min(
        lengthIn(ring, [line.at[0] + n[0], line.at[1] + n[1]], line.way),
        lengthIn(ring, [line.at[0] - n[0], line.at[1] - n[1]], line.way),
      );
      for (const edge of edges) {
        if (Math.abs(edge.way[0] * line.way[1] - edge.way[1] * line.way[0]) > 0.1) continue;
        const off = Math.abs(
          (edge.a[0] - line.at[0]) * -line.way[1] + (edge.a[1] - line.at[1]) * line.way[0],
        );
        if (off < 0.8) beside += edge.long;
      }
    }
    let cost =
      (THROUGH * through - ALONG * Math.min(beside, run)) / run +
      (0.75 * run) / Math.sqrt(area) +
      0.35 * (1 - small / (area / 2)) +
      0.12 * chance();
    let lonely = false;
    for (const side of [1, -1] as const) {
      const part = half(outer, line.at, line.way, side);
      cost += 0.35 * Math.min(3, roundness(part));
      const front = frontOf(part, isOpen);
      if (front < 1.4) lonely = true;
      if (front < 3.2) cost += front < 1.4 ? LONELY : 0.6;
    }
    if (!best || cost < best.cost) best = { cost, ...line, lonely };
  }
  // Better one large house on the street than a second one behind it.
  if (!best || (shape.length === 1 && best.lonely && area < deep)) {
    if (shape.length === 1) done.push(shape);
    else throw new Error(`A block with a yard cannot be divided at ${middle.join(", ")}`);
    return;
  }
  const { at, way: to } = best;
  if (shape.length === 1 && crossings(outer, at, to) === 2) {
    for (const side of [1, -1] as const) {
      const part = half(outer, at, to, side);
      if (areaOf(part) > 0.5) divide([part], near, isOpen, done, sizes);
    }
    return;
  }
  const FAR = 2000;
  const sheet = (side: number): Shape => {
    const a: Point = [at[0] - to[0] * FAR, at[1] - to[1] * FAR];
    const b: Point = [at[0] + to[0] * FAR, at[1] + to[1] * FAR];
    const n: Point = [-to[1] * FAR * side, to[0] * FAR * side];
    return [
      side > 0
        ? [a, b, [b[0] + n[0], b[1] + n[1]], [a[0] + n[0], a[1] + n[1]]]
        : [b, a, [a[0] + n[0], a[1] + n[1]], [b[0] + n[0], b[1] + n[1]]],
    ];
  };
  for (const side of [1, -1])
    for (const part of common([shape], [sheet(side)]))
      if (areaOfShapes([part]) > 0.5) divide(part, near, isOpen, done, sizes);
}

/** Whether a plot is one real house: the two cover each other for the most part. */
export function isReal(shape: Shape, reals: Real[]): boolean {
  const area = areaOfShapes([shape]);
  return reals.some(({ ring, area: own }) => {
    if (own > area * 1.7 || area > own * 1.7) return false;
    const both = areaOfShapes(common([shape], [[ring]]));
    return both / (area + own - both) > 0.62;
  });
}

/** Gives corners that nearly meet one place, puts a corner wherever another plot has one, and finds the neighbours. */
export function weave(rings: Point[][], isOpen: (p: Point) => boolean): Omit<Plot, "real">[] {
  const NEAR = 0.12;
  const cells = new Map<string, Point[]>();
  const cell = (x: number, z: number) => `${x},${z}`;
  const around = ([x, z]: Point, reach: number) => {
    const list: Point[] = [];
    for (let i = Math.floor(x - reach); i <= Math.floor(x + reach); i++)
      for (let j = Math.floor(z - reach); j <= Math.floor(z + reach); j++)
        list.push(...(cells.get(cell(i, j)) ?? []));
    return list;
  };
  const same = (p: Point) => {
    const known = around(p, NEAR).find((q) => distance(p, q) < NEAR);
    if (known) return known;
    const key = cell(Math.floor(p[0]), Math.floor(p[1]));
    cells.set(key, [...(cells.get(key) ?? []), p]);
    return p;
  };
  const shared = rings.map((ring) => ring.map(same).filter((p, i, all) => p !== all.at(i - 1)));
  const full = shared.map((ring) =>
    ring.flatMap((a, i) => {
      const b = ring[(i + 1) % ring.length]!;
      const between = new Map<Point, number>();
      const long = distance(a, b);
      for (let t = 0; t <= long + 1; t += 1) {
        const s = Math.min(1, t / long);
        for (const q of around([a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s], 1)) {
          if (q === a || q === b) continue;
          const on = nearestOn(q, a, b);
          if (on.far < NEAR && on.t > 0 && on.t < 1) between.set(q, on.t);
        }
      }
      return [a, ...[...between].sort((p, q) => p[1] - q[1]).map(([q]) => q)];
    }),
  );
  // Where an outline comes to one place twice, there is a splinter: only the larger part is the house.
  for (const ring of full)
    for (let i = 0; i < ring.length; i++) {
      const k = ring.indexOf(ring[i]!, i + 1);
      if (k < 0) continue;
      const [part, rest] = [ring.slice(i, k), [...ring.slice(0, i), ...ring.slice(k)]];
      ring.splice(0, ring.length, ...(areaOf(part) > areaOf(rest) ? part : rest));
      i = -1;
    }
  const names = new Map<Point, number>();
  const name = (p: Point) => names.get(p) ?? (names.set(p, names.size), names.size - 1);
  const owner = new Map<string, number>();
  full.forEach((ring, k) =>
    ring.forEach((a, i) => owner.set(`${name(a)}>${name(ring[(i + 1) % ring.length]!)}`, k)),
  );
  return full.map((ring) => {
    const beside = ring.map(
      (a, i) => owner.get(`${name(ring[(i + 1) % ring.length]!)}>${name(a)}`) ?? -1,
    );
    const turn = signedArea(ring) > 0 ? 1 : -1;
    const open = ring.map((a, i) => {
      if (beside[i] !== -1) return false;
      const b = ring[(i + 1) % ring.length]!;
      const long = distance(a, b) || 1;
      const out: Point = [
        ((b[1] - a[1]) / long) * 0.7 * turn,
        (-(b[0] - a[0]) / long) * 0.7 * turn,
      ];
      return isOpen([(a[0] + b[0]) / 2 + out[0], (a[1] + b[1]) / 2 + out[1]]);
    });
    return { ring, beside, open };
  });
}

const doorway = ({ ring, open }: Omit<Plot, "real">) => {
  let run = 0;
  let most = 0;
  // Twice around, for a stretch that runs over the first corner.
  for (let k = 0; k < ring.length * 2; k++) {
    const i = k % ring.length;
    run = open[i] ? run + distance(ring[i]!, ring[(i + 1) % ring.length]!) : 0;
    most = Math.max(most, run);
  }
  return most;
};

/** The shortest ways along the edges of the plots, from a street to every plot that has none. */
function passagesTo(plots: Omit<Plot, "real">[]): Passage[] {
  const next = new Map<Point, Map<Point, number>>();
  const link = (a: Point, b: Point) => {
    if (!next.has(a)) next.set(a, new Map());
    next.get(a)!.set(b, distance(a, b));
  };
  const from = new Set<Point>();
  for (const { ring, open } of plots)
    ring.forEach((a, i) => {
      const b = ring[(i + 1) % ring.length]!;
      link(a, b);
      link(b, a);
      if (open[i]) from.add(a).add(b);
    });
  const far = new Map<Point, number>();
  const back = new Map<Point, Point>();
  const queue: [number, Point][] = [...from].map((p) => [0, p]);
  for (const p of from) far.set(p, 0);
  while (queue.length) {
    let first = 0;
    for (let i = 1; i < queue.length; i++) if (queue[i]![0] < queue[first]![0]) first = i;
    const [d, p] = queue[first]!;
    queue[first] = queue.at(-1)!;
    queue.pop();
    if (d > far.get(p)!) continue;
    for (const [q, long] of next.get(p) ?? []) {
      if (d + long >= (far.get(q) ?? Infinity) - 1e-6) continue;
      far.set(q, d + long);
      back.set(q, p);
      queue.push([d + long, q]);
    }
  }
  const lines: Point[][] = [];
  const used = new Set<Point>();
  const lonely = plots.filter((plot) => doorway(plot) < 1.4);
  const reach = ({ ring }: Omit<Plot, "real">) =>
    Math.min(...ring.map((p) => far.get(p) ?? Infinity));
  for (const plot of lonely.sort((a, b) => reach(b) - reach(a))) {
    // A little along the plot, so there is room for its door.
    let end: Point | undefined;
    let best = Infinity;
    plot.ring.forEach((p, i) => {
      for (const q of [plot.ring.at(i - 1)!, plot.ring[(i + 1) % plot.ring.length]!]) {
        const d = far.get(p) ?? Infinity;
        const long = distance(p, q);
        const cost = d + long * 0.3 + (long < 2.2 ? 6 : 0);
        if (back.get(p) !== q && cost < best) [best, end] = [cost, p];
      }
    });
    if (!end) continue;
    const start = end;
    const along = [
      plot.ring.at(plot.ring.indexOf(start) - 1)!,
      plot.ring[(plot.ring.indexOf(start) + 1) % plot.ring.length]!,
    ]
      .filter((q) => back.get(start) !== q)
      .sort((a, b) => Math.abs(distance(start, a) - 4) - Math.abs(distance(start, b) - 4))[0]!;
    const long = distance(start, along);
    const t = Math.min(1, 2.6 / long);
    const line: Point[] = [
      [start[0] + (along[0] - start[0]) * t, start[1] + (along[1] - start[1]) * t],
      start,
    ];
    for (let p = start; back.has(p) && !used.has(p);) {
      used.add(p);
      p = back.get(p)!;
      line.push(p);
    }
    lines.push(line.reverse());
  }
  const round = (v: number) => Math.round(v * 10) / 10;
  return lines.map((line) => ({
    line: line.map(([x, z]): Point => [round(x), round(z)]),
    width: PASSAGE,
  }));
}

/** Twice the area divided by the length of the outline is about the width of a long shape. */
const isThin = ([ring]: Shape) =>
  (2 * areaOf(ring!)) / edgesOf(ring!).reduce((sum, { long }) => sum + long, 0) < THIN;

export const isSmall = (least: number) => (shape: Shape) =>
  areaOfShapes([shape]) < least || isThin(shape);

/** Slivers go to the neighbour with which they share the longest wall. */
export function withoutSlivers(shapes: Shape[], isSliver: (shape: Shape) => boolean): Shape[] {
  const list = [...shapes];
  const boxes = list.map(([ring]) => boxOf(ring!));
  for (;;) {
    const at = list.findIndex(isSliver);
    if (at < 0) return list;
    const [sliver] = list.splice(at, 1) as [Shape];
    boxes.splice(at, 1);
    const wide = grow([sliver], 0.3);
    const own = boxOf(wide[0]![0]!);
    let best = -1;
    let most = 0.4;
    list.forEach((shape, i) => {
      if (!meet(own, boxes[i]!)) return;
      const shared = areaOfShapes(common(wide, [shape]));
      if (shared > most) [most, best] = [shared, i];
    });
    if (best < 0) continue;
    const joined = join([...grow([sliver], 0.02), list[best]!]);
    if (joined.length === 1 && joined[0]!.length === 1) {
      list[best] = joined[0]!;
      boxes[best] = boxOf(joined[0]![0]!);
    }
  }
}

/** Tells whether somebody can walk at a place: on streets and squares, and outside the ring road. */
export function walkedGround(ring: Point[], open: Shape[], built: Shape[]) {
  const box = boxOf(ring);
  const plan = new Raster(box.x0 - 5, box.z0 - 5, box.x1 + 5, box.z1 + 5, 0.4);
  plan.cells.fill(1);
  plan.fill(ring, 0);
  for (const [outer] of open) plan.fill(outer!, 1);
  // The ground of the streets is one shape with many holes. The blocks fill them again.
  for (const [outer] of built) plan.fill(outer!, 0);
  return ([x, z]: Point) => plan.at(x, z) > 0.5;
}

/** The outlines that are single houses, ready to be compared. */
export const realsOf = (outlines: Point[][], { single }: Sizes): Real[] =>
  outlines
    .map((ring) => simplifyRing(ring, 0.5))
    .map((ring) => ({ ring, box: boxOf(ring), area: areaOf(ring), edges: edgesOf(ring) }))
    .filter(({ area }) => area >= single[0] && area <= single[1]);

export function makePlots(
  blocks: Shape[],
  outlines: Point[][],
  isOpen: (p: Point) => boolean,
): { plots: Plot[]; passages: Passage[] } {
  const reals = realsOf(outlines, KSAR);
  const done: Shape[] = [];
  for (const block of blocks)
    // Thin spikes between two streets are no ground for a house.
    for (const part of common(grow(grow([block], -THIN / 2), THIN / 2), [block])) {
      const tidy: Shape = part.map((ring) => simplifyRing(ring, 0.25));
      if (areaOfShapes([tidy]) >= 18) divide(tidy, reals, isOpen, done);
    }
  const first = weave(
    withoutSlivers(done, isSmall(22)).map(([ring]) => ring!),
    isOpen,
  );
  const passages = passagesTo(first);
  const ways = streetGround(passages).map((shape) => ({ shape, box: boxOf(shape[0]!) }));
  const isPassage = (p: Point) =>
    ways.some(
      ({ shape, box }) => meet(box, { x0: p[0], x1: p[0], z0: p[1], z1: p[1] }) && isIn(p, shape),
    );
  const shapes = first.flatMap(({ ring }) => {
    const own = boxOf(ring);
    const near = ways.filter(({ box }) => meet(box, own)).map(({ shape }) => shape);
    return near.length ? cut([[ring]], near) : [[ring]];
  });
  const walked = (p: Point) => isOpen(p) || isPassage(p);
  let left = withoutSlivers(shapes, isSmall(18));
  let woven = weave(
    left.map(([ring]) => ring!),
    walked,
  );
  for (let round = 0; round < 3; round++) {
    // A passage may have taken the only front of a house. What is left belongs to the house beside it.
    const shut = new Set(left.filter((_, i) => doorway(woven[i]!) < 1));
    if (!shut.size) break;
    left = withoutSlivers(left, (shape) => shut.has(shape));
    woven = weave(
      left.map(([ring]) => ring!),
      walked,
    );
  }
  const plots = woven.map((plot) => {
    const own = boxOf(plot.ring);
    return {
      ...plot,
      real: isReal(
        [plot.ring],
        reals.filter(({ box }) => meet(box, own)),
      ),
    };
  });
  return { plots, passages };
}
