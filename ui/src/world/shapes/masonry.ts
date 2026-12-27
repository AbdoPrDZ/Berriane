// What masons make, for everything that is built: walls with openings, boxes, round things, domes, towers.
//
// A `Face` is a surface with its own measures: `s` metres along it, `y` metres above the sea, `out` metres in front of it.

import { joined, signedArea, triangles, type Point } from "../../core/shapes.ts";
import type { Builder, Paint, Place } from "./builder.ts";

/** 0 seen from close by, 1 from the streets around, 2 from far away. */
export type Detail = 0 | 1 | 2;

export interface Face {
  at(s: number, y: number, out: number): Place;
  /** The direction it looks. */
  front(s: number, y: number): Place;
  /** Whether `s` runs to the left for somebody who looks at it. */
  leftwards: boolean;
  /** Height of the ground below. */
  foot(s: number): number;
  long: number;
  /** Height of its upper edge, for the traces of rain. */
  top: number;
}

/** A straight wall from `a` to `b`. Its front is the outside of a ring that runs clockwise on the map. */
export function straight(
  a: Point,
  b: Point,
  top: number,
  foot: (x: number, z: number) => number,
): Face {
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  const [ux, uz] = [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
  const [f0, f1] = [foot(...a), foot(...b)];
  return {
    at: (s, y, out) => [a[0] + ux * s + uz * out, y, a[1] + uz * s - ux * out],
    front: () => [uz, 0, -ux],
    leftwards: true,
    foot: (s) => f0 + ((f1 - f0) * s) / long,
    long,
    top,
  };
}

/** The back of a wall that is `thick` metres thick, with a ground of its own. It is measured from its other end. */
export function otherWay(
  face: Face,
  thick: number,
  foot: (x: number, z: number) => number,
  top = face.top,
): Face {
  const [ax, , az] = face.at(face.long, 0, -thick);
  const [bx, , bz] = face.at(0, 0, -thick);
  return straight([ax, az], [bx, bz], top, foot);
}

/** Fills an outline on a face, leaving the holes free. Points are [s, y]. */
export function fill(
  to: Builder,
  face: Face,
  outline: Point[],
  paint: Paint,
  { holes = [], out = 0 }: { holes?: Point[][]; out?: number } = {},
) {
  const ring = holes.length ? joined(outline, holes) : outline;
  const first = to.corners;
  for (const [s, y] of ring) {
    const foot = face.foot(s);
    to.corner(face.at(s, y, out), face.front(s, y), paint, s, y - foot, face.top - foot);
  }
  const list = triangles(ring);
  const turned = signedArea(outline) > 0 === face.leftwards;
  for (let i = 0; i < list.length; i += 3) {
    const [a, b, c] = [list[i]!, list[i + 1]!, list[i + 2]!];
    if (turned) to.triangle(first + a, first + c, first + b);
    else to.triangle(first + a, first + b, first + c);
  }
}

/** The four corners of a rectangle on a face. */
export const field = (s0: number, s1: number, y0: number, y1: number): Point[] => [
  [s0, y0],
  [s1, y0],
  [s1, y1],
  [s0, y1],
];

export interface Opening {
  /** Metres along the wall to its middle. */
  at: number;
  wide: number;
  low: number;
  high: number;
  /** How much of its height is a round arch. `wide / 2` makes a half circle. */
  arch?: number | undefined;
  /** How far back it goes. */
  deep?: number | undefined;
  /** The paint of its sides, when it is not that of the wall. */
  inner?: Paint | undefined;
}

/** The outline of an opening. */
export function shapeOf(
  { at, wide, low, high, arch = 0 }: Opening,
  detail: Detail = 0,
  smaller = 0,
): Point[] {
  const half = wide / 2 - smaller;
  const [y0, y1] = [low + smaller, high - smaller];
  if (!arch || detail === 2) return field(at - half, at + half, y0, y1);
  const rise = Math.min(arch, y1 - y0);
  const parts = detail === 0 ? 10 : 4;
  const round = Array.from({ length: parts + 1 }, (_, i): Point => {
    const t = (Math.PI * i) / parts;
    return [at + Math.cos(t) * half, y1 - rise + Math.sin(t) * rise];
  });
  return [[at - half, y0], [at + half, y0], ...round];
}

/** The sides of an opening, from the front of the wall back to `deep`. The first edge of its ring is the lower one. */
export function reveal(
  to: Builder,
  face: Face,
  ring: Point[],
  deep: number,
  paint: Paint,
  withLower = true,
) {
  const way = signedArea(ring) > 0;
  ring.forEach((a, i) => {
    if (!i && !withLower) return;
    const b = ring[(i + 1) % ring.length]!;
    const [p, q] = way === face.leftwards ? [b, a] : [a, b];
    const long = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (long < 1e-4) return;
    const [ds, dy] = [(q[0] - p[0]) / long, (q[1] - p[1]) / long];
    const [front, behind] = [face.at(p[0], p[1], 0), face.at(p[0], p[1], -1)];
    const other = face.at(q[0], q[1], 0);
    // Straight out of the side, for somebody in the opening.
    const [ux, uy, uz] = [0, 1, 2].map((k) => (other[k]! - front[k]!) / long) as Place;
    const [vx, vy, vz] = [0, 1, 2].map((k) => behind[k]! - front[k]!) as Place;
    const n: Place = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    // The grain goes on around the edge of the wall.
    const corner = ([s, y]: Point, out: number) =>
      to.corner(
        face.at(s, y, -out),
        n,
        paint,
        s + out * Math.abs(dy),
        y - face.foot(s) + out * Math.abs(ds),
        face.top - face.foot(s),
      );
    const [k0, k1, k2, k3] = [corner(p, 0), corner(q, 0), corner(q, deep), corner(p, deep)];
    to.triangle(k0, k1, k2);
    to.triangle(k0, k2, k3);
  });
}

export interface Band {
  /** Height of its upper edge, or a straight line along the wall. */
  to: number | ((s: number) => number);
  paint: Paint;
}

/**
 * A wall with openings, in one or more painted bands from the foot up. It reaches a little into the ground.
 * The openings stay empty: their sides are drawn, and what closes them is up to the caller.
 */
export function wall(
  to: Builder,
  face: Face,
  bands: Band[],
  openings: Opening[] = [],
  detail: Detail = 0,
  span: [number, number] = [0, face.long],
) {
  const holes = openings.map((one) => ({ one, ring: shapeOf(one, detail) }));
  const below = (s: number) => face.foot(s) - 0.5;
  const edge = ({ to: high }: Band) => (typeof high === "number" ? () => high : high);
  bands.forEach((band, i) =>
    piece(to, face, band.paint, span, i ? edge(bands[i - 1]!) : below, edge(band), holes),
  );
  for (const { one, ring } of holes) {
    const middle = (one.low + one.high) / 2;
    const { paint } = bands.find((band) => middle < edge(band)(one.at)) ?? bands.at(-1)!;
    // Where it goes through the lower edge of the wall, its sides end there too.
    const through = one.low <= below(one.at) + 0.001;
    const sides = through ? ring.map(([s, y]): Point => [s, Math.max(y, below(s))]) : ring;
    reveal(to, face, sides, one.deep ?? 0.2, one.inner ?? paint, !through);
  }
}

/** One band of a wall. Openings may lie in it, cross one of its edges, or go right through. */
function piece(
  to: Builder,
  face: Face,
  paint: Paint,
  [from, until]: [number, number],
  low: (s: number) => number,
  high: (s: number) => number,
  holes: { one: Opening; ring: Point[] }[],
) {
  const inside: Point[][] = [];
  const lower: Point[][] = [];
  const upper: Point[][] = [];
  const through: [number, number][] = [];
  for (const { one, ring } of holes) {
    const foot = low(one.at);
    const roof = high(one.at);
    if (one.high <= foot || one.low >= roof) continue;
    const opensBelow = one.low <= foot + 0.01 || one.low <= face.foot(one.at) + 0.01;
    const opensAbove = one.high >= roof - 0.01;
    if (opensBelow && opensAbove) through.push([one.at - one.wide / 2, one.at + one.wide / 2]);
    else if (opensBelow) lower.push(ring.map(([s, y]) => [s, Math.max(y, low(s))]));
    else if (opensAbove) upper.push(ring.map(([s, y]) => [s, Math.min(y, high(s))]));
    else inside.push(ring);
  }
  through.sort((a, b) => a[0] - b[0]);
  let start = from;
  for (const [s0, s1] of [...through, [until, until] as [number, number]]) {
    if (s0 - start > 0.005) {
      const [a, b] = [start, s0];
      const within = (ring: Point[]) => ring.some(([s]) => s > a && s < b);
      fill(
        to,
        face,
        [
          [a, low(a)],
          ...lower
            .filter(within)
            .sort((p, q) => p[0]![0] - q[0]![0])
            .flatMap((ring) => notch(ring, low)),
          [b, low(b)],
          [b, high(b)],
          ...upper
            .filter(within)
            .sort((p, q) => q[0]![0] - p[0]![0])
            .flatMap((ring) => [
              [ring[1]![0], high(ring[1]![0])] as Point,
              ring[1]!,
              ring[0]!,
              [ring[0]![0], high(ring[0]![0])] as Point,
            ]),
          [a, high(a)],
        ],
        paint,
        { holes: inside.filter(within) },
      );
    }
    start = s1;
  }
}

/** Around an opening that stands on the foot of the wall: up its left side, over it, and down again. */
function notch([left, right, ...rest]: Point[], low: (s: number) => number): Point[] {
  const line: Point[] = [
    [left![0], low(left![0])],
    ...rest.toReversed(),
    [right![0], low(right![0])],
  ];
  // An arch that begins right at the foot would give some corners twice.
  return line.filter(([s, y], i) => {
    const before = line[i - 1];
    return !before || Math.hypot(s - before[0], y - before[1]) > 1e-6;
  });
}

/** The sides of a box on a wall, beside its front. `start` is the one where the wall begins. */
export type Side = "start" | "end" | "over" | "under";
const SIDES: readonly Side[] = ["start", "end", "over", "under"];

/**
 * A box on a face: from `s0` to `s1`, from `y0` to `y1`, and from `back` to `front` metres in front of it.
 * Where something covers a side, leave it out of `sides`.
 */
export function block(
  to: Builder,
  face: Face,
  [s0, s1]: [number, number],
  [y0, y1]: [number, number],
  [back, front]: [number, number],
  paint: Paint,
  sides: readonly Side[] = SIDES,
) {
  const p = (s: number, y: number, out: number) => face.at(s, y, out);
  const [l, r] = face.leftwards ? [s1, s0] : [s0, s1];
  const [left, right] = face.leftwards ? (["end", "start"] as const) : (["start", "end"] as const);
  const [wide, tall, deep] = [s1 - s0, y1 - y0, front - back];
  const on = (across: number, up: number) => ({
    along: [0, across] as [number, number],
    up: [0, up] as [number, number],
    tall: up,
  });
  to.quad(
    [p(l, y0, front), p(r, y0, front), p(r, y1, front), p(l, y1, front)],
    paint,
    on(wide, tall),
  );
  if (sides.includes(right))
    to.quad(
      [p(r, y0, front), p(r, y0, back), p(r, y1, back), p(r, y1, front)],
      paint,
      on(deep, tall),
    );
  if (sides.includes(left))
    to.quad(
      [p(l, y0, back), p(l, y0, front), p(l, y1, front), p(l, y1, back)],
      paint,
      on(deep, tall),
    );
  if (sides.includes("over"))
    to.quad(
      [p(l, y1, front), p(r, y1, front), p(r, y1, back), p(l, y1, back)],
      paint,
      on(wide, deep),
    );
  if (sides.includes("under"))
    to.quad(
      [p(l, y0, back), p(r, y0, back), p(r, y0, front), p(l, y0, front)],
      paint,
      on(wide, deep),
    );
}

/** A flat panel in front of a face, or behind it. */
export const panel = (
  to: Builder,
  face: Face,
  [s0, s1]: [number, number],
  [y0, y1]: [number, number],
  out: number,
  paint: Paint,
) => fill(to, face, field(s0, s1, y0, y1), paint, { out });

/** Points around a middle. The first lies in direction `turn`, and they run clockwise on the map. */
export const circle = ([x, z]: Point, radius: number, parts: number, turn = 0): Point[] =>
  Array.from({ length: parts }, (_, i) => {
    const t = turn + (2 * Math.PI * i) / parts;
    return [x + Math.cos(t) * radius, z + Math.sin(t) * radius];
  });

/** Upright walls around a ring that runs clockwise, and a lid. The upper ring may be another one. */
export function prism(
  to: Builder,
  ring: Point[],
  low: number,
  high: number,
  paint: Paint,
  { over = ring, lid = paint }: { over?: Point[]; lid?: Paint | null } = {},
) {
  let along = 0;
  ring.forEach((a, i) => {
    const k = (i + 1) % ring.length;
    const [b, c, d] = [ring[k]!, over[k]!, over[i]!];
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    to.quad(
      [
        [b[0], low, b[1]],
        [a[0], low, a[1]],
        [d[0], high, d[1]],
        [c[0], high, c[1]],
      ],
      paint,
      { along: [along + long, along], up: [0, high - low], tall: high - low },
    );
    along += long;
  });
  if (lid) to.level(over, high, lid);
}

/**
 * A round body: `line` gives its radius at each height, from below. Its surface is smooth, so few parts are enough.
 * With `sides` it has edges instead, like an eight-sided dome.
 */
export function turnedBody(
  to: Builder,
  [x, z]: Point,
  line: [radius: number, y: number][],
  parts: number,
  paint: Paint,
  { edges = false, turn = 0 }: { edges?: boolean; turn?: number } = {},
) {
  const angle = (i: number) => turn + (2 * Math.PI * i) / parts;
  const at = (t: number, [r, y]: [number, number]): Place => [
    x + Math.cos(t) * r,
    y,
    z + Math.sin(t) * r,
  ];
  const slope = (j: number): [number, number] => {
    const [a, b] = [line[Math.max(0, j - 1)]!, line[Math.min(line.length - 1, j + 1)]!];
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [(b[1] - a[1]) / long, (a[0] - b[0]) / long];
  };
  for (let i = 0; i < parts; i++) {
    const [s, t] = [angle(i), angle(i + 1)];
    for (let j = 0; j + 1 < line.length; j++) {
      const [p, q] = [line[j]!, line[j + 1]!];
      const corner = (angle: number, k: number, one: [number, number]) => {
        const [out, up] = slope(k);
        const way = edges ? (s + t) / 2 : angle;
        return to.corner(
          at(angle, one),
          [Math.cos(way) * out, up, Math.sin(way) * out],
          paint,
          angle * one[0],
          one[1] - line[0]![1],
          line.at(-1)![1] - line[0]![1],
        );
      };
      const [a, b, c, d] = [
        corner(t, j, p),
        corner(s, j, p),
        corner(s, j + 1, q),
        corner(t, j + 1, q),
      ];
      if (p[0] > 1e-3) to.triangle(a, b, c);
      if (q[0] > 1e-3) to.triangle(a, c, d);
    }
  }
}

/** The line of a dome: part of a ball over a circle, `tall` metres high. */
export const domeLine = (
  radius: number,
  tall: number,
  y: number,
  steps: number,
): [number, number][] =>
  Array.from({ length: steps + 1 }, (_, i) => {
    const t = (Math.PI / 2) * (i / steps);
    return [Math.cos(t) * radius, y + Math.sin(t) * tall];
  });
