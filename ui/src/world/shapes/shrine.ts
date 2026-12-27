// The parts of small shrines: pavilions on pillars, cones, soft domes, corner horns.

import type { Point } from "../../core/shapes.ts";
import type { Builder, Paint, Place } from "./builder.ts";
import {
  fill,
  field,
  otherWay,
  prism,
  reveal,
  shapeOf,
  straight,
  turnedBody,
  type Detail,
  type Face,
  type Opening,
} from "./masonry.ts";

/** A square of the map: its middle, half its side, and the direction of its first side from east towards south. */
export interface Square {
  at: Point;
  half: number;
  turn: number;
}

/** A point of a square: `u` along its first side, `v` across, both from its middle. */
export const inSquare = ({ at: [x, z], turn }: Square, u: number, v: number): Point => [
  x + Math.cos(turn) * u - Math.sin(turn) * v,
  z + Math.sin(turn) * u + Math.cos(turn) * v,
];

export const cornersOfSquare = (one: Square, half = one.half): Point[] => [
  inSquare(one, -half, -half),
  inSquare(one, half, -half),
  inSquare(one, half, half),
  inSquare(one, -half, half),
];

/** The four faces of a square, looking away from its middle. */
export const facesOf = (one: Square, foot: number, top: number, half = one.half): Face[] => {
  const ring = cornersOfSquare(one, half);
  return ring.map((a, i) => straight(a, ring[(i + 1) % 4]!, top, () => foot));
};

/** Round in plan at its tip, square with soft corners at its foot. `line` is the share of its width at each height. */
export function softDome(
  to: Builder,
  base: Square,
  line: [share: number, y: number][],
  parts: number,
  paint: Paint,
) {
  const low = line[0]![1];
  const rows = line.map(([share, y], r): Place[] => {
    // The corners grow softer towards the top.
    const power = 2 + 3.5 * (1 - r / (line.length - 1));
    return Array.from({ length: parts + 1 }, (_, i) => {
      const t = (2 * Math.PI * i) / parts;
      const [c, s] = [Math.cos(t), Math.sin(t)];
      const far =
        (base.half * share) / (Math.abs(c) ** power + Math.abs(s) ** power) ** (1 / power);
      const [x, z] = inSquare(base, c * far, s * far);
      return [x, y, z];
    });
  });
  const first = to.corners;
  rows.forEach((row, r) =>
    row.forEach((p, i) => {
      const before = row[i ? i - 1 : parts - 1]!;
      const after = row[i < parts ? i + 1 : 1]!;
      const [down, up] = [
        rows[Math.max(0, r - 1)]![i]!,
        rows[Math.min(rows.length - 1, r + 1)]![i]!,
      ];
      const [ax, , az] = [0, 1, 2].map((k) => after[k]! - before[k]!) as Place;
      const [ux, uy, uz] = [0, 1, 2].map((k) => up[k]! - down[k]!) as Place;
      const n: Place = [-az * uy, az * ux - ax * uz, ax * uy];
      const long = Math.hypot(...n);
      to.corner(
        p,
        long > 1e-6 ? [-n[0] / long, -n[1] / long, -n[2] / long] : [0, 1, 0],
        paint,
        (i / parts) * base.half * 7,
        p[1] - low,
        line.at(-1)![1] - low,
      );
    }),
  );
  for (let r = 0; r + 1 < rows.length; r++)
    for (let i = 0; i < parts; i++) {
      const k = first + r * (parts + 1) + i;
      const over = k + parts + 1;
      to.triangle(k, over, over + 1);
      to.triangle(k, over + 1, k + 1);
    }
}

/** A cone with a small knob on its tip. */
export function cone(
  to: Builder,
  at: Point,
  radius: number,
  [low, high]: [number, number],
  paint: Paint,
  detail: Detail,
) {
  const parts = [18, 10, 6][detail]!;
  const line: [number, number][] =
    detail === 2
      ? [
          [radius, low],
          [0, high],
        ]
      : [
          [radius, low],
          [radius * 0.93, low + (high - low) * 0.05],
          [radius * 0.08, high - (high - low) * 0.06],
        ];
  turnedBody(to, at, line, parts, paint);
  if (detail < 2) knob(to, at, high - (high - low) * 0.07, 0.075 + radius * 0.02, paint, detail);
}

const knob = (to: Builder, at: Point, y: number, radius: number, paint: Paint, detail: Detail) =>
  turnedBody(
    to,
    at,
    [
      [0.0, y],
      [radius, y + radius],
      [0, y + radius * 2.1],
    ],
    detail ? 5 : 8,
    paint,
  );

/** The horn on a corner: narrower towards its tip, with a knob. */
export function horn(
  to: Builder,
  at: Point,
  [low, high]: [number, number],
  wide: number,
  paint: Paint,
  detail: Detail,
  turn = 0,
) {
  const body = high - low;
  const square = (half: number): Point[] => cornersOfSquare({ at, half, turn });
  if (detail === 2)
    return prism(to, square(wide / 2), low, high, paint, { over: square(wide / 5) });
  prism(to, square(wide / 2), low, low + body * 0.62, paint, {
    over: square(wide * 0.4),
    lid: null,
  });
  prism(to, square(wide * 0.4), low + body * 0.62, high - body * 0.14, paint, {
    over: square(wide * 0.13),
  });
  knob(to, at, high - body * 0.17, wide * 0.24, paint, detail);
}

export interface Pavilion {
  square: Square;
  foot: number;
  /** Height of its walls. */
  wall: number;
  /** Width and height of the opening on each side, and how much of the height is the arch. */
  arch: { wide: number; high: number; rise: number; low?: number };
  thick: number;
  horns: { high: number; wide: number };
}

/** A small room open on all four sides. Its cone or dome is put on by the caller. */
export function pavilion(to: Builder, one: Pavilion, paint: Paint, detail: Detail) {
  const { square, foot, wall, arch, thick, horns } = one;
  const top = foot + wall;
  const ceiling = top - 0.22;
  const covered: Paint = { ...paint, covered: true };
  for (const face of facesOf(square, foot, top)) {
    const opening: Opening = {
      at: face.long / 2,
      wide: arch.wide,
      low: foot + (arch.low ?? -0.2),
      high: foot + arch.high,
      arch: arch.rise,
    };
    const hole = shapeOf(opening, detail);
    for (const [side, own] of [
      [face, paint],
      [otherWay(face, thick, () => foot, ceiling), covered],
    ] as const) {
      const y1 = side === face ? top : ceiling;
      const long = side.long;
      const free = arch.low !== undefined;
      const outline: Point[] = free
        ? field(0, long, foot - 0.4, y1)
        : [
            [0, foot - 0.4],
            [hole[0]![0], foot - 0.4],
            ...hole.slice(2).toReversed(),
            [hole[1]![0], foot - 0.4],
            [long, foot - 0.4],
            [long, y1],
            [0, y1],
          ];
      // The opening lies in the middle, so it is the same from both sides.
      fill(to, side, outline, own, { holes: free ? [hole] : [] });
    }
    reveal(to, face, hole, thick, paint);
  }
  const ring = cornersOfSquare(square);
  to.level(ring, top, paint);
  to.level(cornersOfSquare(square, square.half - thick * 0.5), ceiling, covered, true);
  for (const [x, z] of cornersOfSquare(square, square.half - horns.wide / 2))
    horn(to, [x, z], [top - 0.05, top + horns.high], horns.wide, paint, detail, square.turn);
}

/** A grave of rammed earth or plaster: a low, long block with soft ends. */
export function grave(
  to: Builder,
  at: Point,
  turn: number,
  [long, wide, high]: [number, number, number],
  foot: number,
  paint: Paint,
) {
  const place = (u: number, v: number): Point => inSquare({ at, half: 0, turn }, u, v);
  const ring = (by: number): Point[] => [
    place(-long / 2 + by, -wide / 2 + by),
    place(long / 2 - by, -wide / 2 + by * 1.4),
    place(long / 2 - by, wide / 2 - by),
    place(-long / 2 + by * 1.5, wide / 2 - by),
  ];
  prism(to, ring(0), foot - 0.15, foot + high, paint, { over: ring(0.09) });
}
