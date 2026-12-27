// Whole parts of buildings: roofs with their parapets, and arcades with the covered way behind them.

import { inset, triangles, type Point } from "../../core/shapes.ts";
import type { Floor } from "../../core/walk.ts";
import type { Builder, Paint, Place } from "./builder.ts";
import { door } from "./joinery.ts";
import { block, fill, straight, wall, type Detail, type Face, type Opening } from "./masonry.ts";

/** The point of the map at `s` metres along a face, `out` metres in front of it. */
export const spot = (face: Face, s: number, out: number): Point => {
  const [x, , z] = face.at(s, 0, out);
  return [x, z];
};

/** The same wall further back, looking the same way. */
export const behind = (face: Face, deep: number, top = face.top): Face =>
  straight(spot(face, 0, -deep), spot(face, face.long, -deep), top, footOf(face));

/** The other side of a wall that is `thick` metres thick. It is measured from its other end. */
export const otherSide = (face: Face, thick: number, top = face.top): Face =>
  straight(spot(face, face.long, -thick), spot(face, 0, -thick), top, footOf(face));

/** The height of the ground below a face, also in front of it and behind it. */
const footOf = (face: Face) => {
  const [ax, az] = spot(face, 0, 0);
  const [bx, bz] = spot(face, face.long, 0);
  return (x: number, z: number) =>
    face.foot(((x - ax) * (bx - ax) + (z - az) * (bz - az)) / face.long);
};

export const mirrored = (openings: Opening[], long: number): Opening[] =>
  openings.map((one) => ({ ...one, at: long - one.at }));

/** A flat roof over a ring that runs clockwise, with a parapet. The outer sides are not drawn. */
export function flatRoof(
  to: Builder,
  ring: Point[],
  floor: number,
  top: number,
  paints: { wall: Paint; floor: Paint },
  thick = 0.24,
) {
  const inner = inset(ring, thick);
  if (!inner || top - floor < 0.05) return to.level(ring, top, paints.floor);
  to.level(inner, floor, paints.floor);
  to.band(ring, inner, top, paints.wall);
  inner.forEach((a, i) => {
    const b = inner[(i + 1) % inner.length]!;
    to.upright(b, a, floor, top, paints.wall);
  });
}

/** A plain building: walls around a ring that runs clockwise, and its roof. `skip` names walls that are drawn elsewhere. */
export function plainHouse(
  to: Builder,
  ring: Point[],
  foot: (x: number, z: number) => number,
  { floor, top }: { floor: number; top: number },
  paints: { wall: Paint; floor: Paint },
  skip: number[] = [],
) {
  ring.forEach((a, i) => {
    if (skip.includes(i)) return;
    wall(to, straight(a, ring[(i + 1) % ring.length]!, top, foot), [
      { to: top, paint: paints.wall },
    ]);
  });
  flatRoof(to, ring, floor, top, paints);
}

export interface Arcade {
  arches: Opening[];
  /** Metres along the wall over which the covered way runs. */
  span: [number, number];
  /** From the front of the arches to the wall behind. */
  deep: number;
  /** Height of its ceiling above the sea. */
  ceiling: number;
  /** How thick the pillars are. */
  thick: number;
  doors?: (Opening & { paint: Paint; leaves?: number })[];
  /** Openings without a door in the wall behind. */
  gaps?: Opening[];
  /** Ends that stay open, for a street that goes on. */
  openEnds?: { start?: boolean; end?: boolean };
}

/** The covered way behind the arches of a wall. The front of the wall itself is not drawn. */
export function coveredWay(
  to: Builder,
  face: Face,
  { arches, span: [s0, s1], deep, ceiling, thick, doors = [], gaps = [], openEnds = {} }: Arcade,
  paints: { wall: Paint; floor: Paint },
  detail: Detail,
) {
  const under: Paint = { ...paints.wall, covered: true };
  const back = behind(face, deep, ceiling);
  const holes = [...doors, ...gaps];
  wall(to, back, [{ to: ceiling, paint: under }], detail === 2 ? gaps : holes, detail, [s0, s1]);
  for (const { paint, leaves, ...one } of doors) {
    const leaf: Paint = { ...paint, covered: true };
    if (detail === 2) {
      const [a, b] = [one.at - one.wide / 2, one.at + one.wide / 2];
      fill(
        to,
        back,
        [
          [a, one.low],
          [b, one.low],
          [b, one.high],
          [a, one.high],
        ],
        leaf,
        {
          out: 0.02,
        },
      );
    } else door(to, back, one, leaf, detail, { leaves: leaves ?? 1 });
  }
  const ring = [
    spot(face, s0, -deep),
    spot(face, s1, -deep),
    spot(face, s1, detail === 2 ? -0.02 : -thick),
    spot(face, s0, detail === 2 ? -0.02 : -thick),
  ].toReversed();
  to.level(ring, ceiling, under, true);
  // The floor follows the ground, a step above it.
  const step = 0.12;
  const y = (s: number) => face.foot(s) + step;
  to.quad(
    [
      face.at(s1, y(s1), 0.12),
      face.at(s0, y(s0), 0.12),
      face.at(s0, y(s0), -deep),
      face.at(s1, y(s1), -deep),
    ],
    { ...paints.floor, covered: true },
  );
  to.quad(
    [
      face.at(s1, y(s1) - 0.6, 0.12),
      face.at(s0, y(s0) - 0.6, 0.12),
      face.at(s0, y(s0), 0.12),
      face.at(s1, y(s1), 0.12),
    ],
    paints.floor,
  );
  if (detail === 2) return;
  const inside = otherSide(face, thick, ceiling);
  wall(
    to,
    inside,
    [{ to: ceiling, paint: under }],
    mirrored(arches, face.long).map((one) => ({ ...one, deep: 0 })),
    detail,
    [face.long - s1, face.long - s0],
  );
  for (const [s, isStart] of [
    [s0, true],
    [s1, false],
  ] as const) {
    if (isStart ? openEnds.start : openEnds.end) continue;
    const [a, b] = isStart
      ? [spot(face, s, -thick), spot(face, s, -deep)]
      : [spot(face, s, -deep), spot(face, s, -thick)];
    to.upright(a, b, face.foot(s) - 0.3, ceiling, under, { foot: face.foot(s) });
  }
}

/** The stone that sticks out at the top of a pillar, where the arch begins. */
export function imposts(
  to: Builder,
  face: Face,
  arches: Opening[],
  thick: number,
  paint: Paint,
  { tall = 0.12, out = 0.07 }: { tall?: number; out?: number } = {},
) {
  arches.forEach((one, i) => {
    const next = arches[i + 1];
    if (!next) return;
    const y = Math.min(one.high - (one.arch ?? 0), next.high - (next.arch ?? 0));
    const [a, b] = [one.at + one.wide / 2, next.at - next.wide / 2];
    if (b - a > 1.2) return;
    block(to, face, [a - out, b + out], [y - tall, y], [-thick - out, out], paint);
  });
}

/**
 * Ground that is drawn with a building: a slope, a bank, steps in the rock. The rows run away from somebody who sees the
 * points of a row from left to right.
 */
export function cloth(to: Builder, rows: Place[][], paint: Paint) {
  const at = (r: number, c: number) =>
    rows[Math.min(rows.length - 1, Math.max(0, r))]![
      Math.min(rows[0]!.length - 1, Math.max(0, c))
    ]!;
  const first = to.corners;
  const wide = rows[0]!.length;
  rows.forEach((row, r) =>
    row.forEach((here, c) => {
      const [w, e, n, s] = [at(r, c - 1), at(r, c + 1), at(r + 1, c), at(r - 1, c)];
      const [ux, uy, uz] = [0, 1, 2].map((k) => e[k]! - w[k]!) as Place;
      const [vx, vy, vz] = [0, 1, 2].map((k) => n[k]! - s[k]!) as Place;
      const up: Place = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
      const long = Math.hypot(...up) || 1;
      to.corner(here, [up[0] / long, up[1] / long, up[2] / long], paint, here[0], here[2]);
    }),
  );
  for (let r = 0; r + 1 < rows.length; r++)
    for (let c = 0; c + 1 < wide; c++) {
      const k = first + r * wide + c;
      to.triangle(k, k + 1, k + wide + 1);
      to.triangle(k, k + wide + 1, k + wide);
    }
}

/** The same ground for walking, in pieces of `each` points. */
export function floorsOf(rows: Place[][], each = 1): Floor[] {
  const floors: Floor[] = [];
  for (let r = 0; r + 1 < rows.length; r += each)
    for (let c = 0; c + 1 < rows[0]!.length; c += each) {
      const [r1, c1] = [
        Math.min(rows.length - 1, r + each),
        Math.min(rows[0]!.length - 1, c + each),
      ];
      const corners = [rows[r]![c]!, rows[r]![c1]!, rows[r1]![c1]!, rows[r1]![c]!];
      floors.push({
        ring: corners.map(([x, , z]): Point => [x, z]),
        heights: corners.map(([, y]) => y),
      });
    }
  return floors;
}

/** A pavement along a wall: it follows the ground, a kerb's height over it. `span` runs along the wall. */
export function pavement(
  face: Face,
  [s0, s1]: [number, number],
  wide: number,
  land: (x: number, z: number) => number,
  { high = 0.12, each = 4 } = {},
) {
  const count = Math.max(1, Math.ceil((s1 - s0) / each));
  const rows = Array.from({ length: count + 1 }, (_, i) => {
    const s = s0 + ((s1 - s0) * i) / count;
    return [0, wide / 2, wide].map((out): Place => {
      const y = land(...spot(face, s, out)) + high;
      return face.at(s, y, out);
    });
  });
  return {
    floors: floorsOf(rows),
    draw(to: Builder, paint: Paint, kerb: Paint) {
      cloth(to, rows, paint);
      const drop = (a: Place, b: Place) => {
        const under = ([x, y, z]: Place): Place => [x, y - high - 0.25, z];
        to.quad([under(a), under(b), b, a], kerb);
      };
      for (let i = 0; i < count; i++) drop(rows[i + 1]![2]!, rows[i]![2]!);
      for (const [row, flip] of [
        [rows[0]!, true],
        [rows[count]!, false],
      ] as const)
        for (let k = 0; k < 2; k++) drop(row[flip ? k + 1 : k]!, row[flip ? k : k + 1]!);
    },
  };
}

/** Paving over the ground inside a ring. It follows the ground, so large pieces are split. */
export function laid(
  to: Builder,
  ring: Point[],
  land: (x: number, z: number) => number,
  paint: Paint,
  { each = 4, over = 0.06 } = {},
) {
  const put = ([x, z]: Point) => to.corner([x, land(x, z) + over, z], [0, 1, 0], paint, x, z);
  const far = (a: Point, b: Point) => Math.hypot(b[0] - a[0], b[1] - a[1]);
  const split = (a: Point, b: Point, c: Point) => {
    const [ab, bc, ca] = [far(a, b), far(b, c), far(c, a)];
    const most = Math.max(ab, bc, ca);
    if (most <= each) {
      // Seen from above, whichever way the corners run.
      const turned = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 0;
      const [k0, k1, k2] = [put(a), put(b), put(c)];
      return turned ? to.triangle(k0, k2, k1) : to.triangle(k0, k1, k2);
    }
    const [p, q, r] = most === ab ? [a, b, c] : most === bc ? [b, c, a] : [c, a, b];
    const middle: Point = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
    split(p, middle, r);
    split(middle, q, r);
  };
  const list = triangles(ring);
  for (let i = 0; i < list.length; i += 3)
    split(ring[list[i]!]!, ring[list[i + 1]!]!, ring[list[i + 2]!]!);
}
