// Walls of a garden, boulders and upright stones.

import type { Point } from "../../core/shapes.ts";
import type { Builder, Paint, Place } from "./builder.ts";
import type { Detail } from "./masonry.ts";

/** The corners of a line moved to one side, and how far along the line each of them lies. */
export function besideLine(line: Point[], by: number, closed: boolean): Point[] {
  const count = line.length;
  const way = (i: number): Point | undefined => {
    if (!closed && (i < 0 || i >= count - 1)) return undefined;
    const [a, b] = [line[(i + count) % count]!, line[(i + 1 + count) % count]!];
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
  };
  return line.map(([x, z], i) => {
    const before = way(i - 1) ?? way(i)!;
    const after = way(i) ?? before;
    const [nx, nz] = [before[1] + after[1], -(before[0] + after[0])];
    const square = nx * nx + nz * nz;
    // Twice the usual thickness is the most a sharp corner gets.
    const far = Math.min(2 / Math.max(square, 0.2), 1) * 1;
    return [x + nx * by * far, z + nz * by * far];
  });
}

export interface LowWall {
  line: Point[];
  low: (x: number, z: number) => number;
  high: (x: number, z: number) => number;
  thick: number;
  closed?: boolean;
  /** Another paint for its upper side. */
  cap?: Paint;
}

/** A wall along a line that may bend and climb. */
export function lowWall(
  to: Builder,
  { line, low, high, thick, closed = false, cap }: LowWall,
  paint: Paint,
) {
  const left = besideLine(line, thick / 2, closed);
  const right = besideLine(line, -thick / 2, closed);
  const count = closed ? line.length : line.length - 1;
  let along = 0;
  for (let i = 0; i < count; i++) {
    const k = (i + 1) % line.length;
    const [a, b] = [line[i]!, line[k]!];
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const [ya, yb] = [high(...a), high(...b)];
    const [fa, fb] = [low(...a), low(...b)];
    const at = ([x, z]: Point, y: number): Place => [x, y, z];
    const tall = Math.max(ya - fa, yb - fb);
    const on = {
      along: [along + long, along] as [number, number],
      up: [0, tall] as [number, number],
      tall,
    };
    const [l0, l1, r0, r1] = [left[i]!, left[k]!, right[i]!, right[k]!];
    to.quad([at(l1, fb), at(l0, fa), at(l0, ya), at(l1, yb)], paint, on);
    to.quad([at(r0, fa), at(r1, fb), at(r1, yb), at(r0, ya)], paint, {
      ...on,
      along: [along, along + long],
    });
    to.quad([at(l1, yb), at(l0, ya), at(r0, ya), at(r1, yb)], cap ?? paint);
    if (!closed && i === 0) to.quad([at(l0, fa), at(r0, fa), at(r0, ya), at(l0, ya)], paint);
    if (!closed && i === count - 1)
      to.quad([at(r1, fb), at(l1, fb), at(l1, yb), at(r1, yb)], paint);
    along += long;
  }
}

/** The outlines of a wall in pieces, for the way people walk. */
export const piecesOf = (line: Point[], thick: number, closed = false): Point[][] => {
  const left = besideLine(line, thick / 2, closed);
  const right = besideLine(line, -thick / 2, closed);
  return Array.from({ length: closed ? line.length : line.length - 1 }, (_, i) => {
    const k = (i + 1) % line.length;
    return [left[i]!, left[k]!, right[k]!, right[i]!];
  });
};

/** Corners every `step` metres along a line, so it can follow the ground. */
export function finer(line: Point[], step: number, closed = false): Point[] {
  const count = closed ? line.length : line.length - 1;
  const points: Point[] = [];
  for (let i = 0; i < count; i++) {
    const [a, b] = [line[i]!, line[(i + 1) % line.length]!];
    const parts = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
    for (let k = 0; k < parts; k++)
      points.push([a[0] + ((b[0] - a[0]) * k) / parts, a[1] + ((b[1] - a[1]) * k) / parts]);
  }
  if (!closed) points.push(line.at(-1)!);
  return points;
}

function flat(to: Builder, a: Place, b: Place, c: Place, paint: Paint) {
  const [ux, uy, uz] = [0, 1, 2].map((k) => b[k]! - a[k]!) as Place;
  const [vx, vy, vz] = [0, 1, 2].map((k) => c[k]! - a[k]!) as Place;
  const n: Place = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
  const long = Math.hypot(...n) || 1;
  const normal: Place = [n[0] / long, n[1] / long, n[2] / long];
  const [i, j, k] = [a, b, c].map((p) =>
    to.corner(p, normal, paint, p[0] + p[2] * 0.37, p[1] + p[2] * 0.21),
  ) as Place;
  to.triangle(i, j, k);
}

/** A block of rock with broken edges, half in the ground. */
export function boulder(
  to: Builder,
  [x, y, z]: Place,
  [wide, high, deep]: Place,
  turn: number,
  chance: () => number,
  paint: Paint,
  detail: Detail,
) {
  const [rows, parts] = (
    [
      [4, 8],
      [3, 6],
      [2, 5],
    ] as const
  )[detail];
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  const points = Array.from({ length: rows + 1 }, (_, r) =>
    Array.from({ length: parts }, (_, i): Place => {
      const lift = (r / rows) * (Math.PI / 2 + 0.35) - 0.35;
      const t = (2 * Math.PI * (i + (r % 2) * 0.5)) / parts;
      const p: Place = [Math.cos(lift) * Math.cos(t), Math.sin(lift), Math.cos(lift) * Math.sin(t)];
      // Pushed towards a box, and every corner a little differently.
      const most = Math.max(...p.map(Math.abs));
      const far = (0.5 / most + 0.5) * (0.92 + chance() * 0.14);
      const [u, v] = [(p[0] * far * wide) / 2, (p[2] * far * deep) / 2];
      return [x + u * c - v * s, y + p[1] * far * high, z + u * s + v * c];
    }),
  );
  // One point is enough at the top.
  points[rows] = points[rows]!.map(() => points[rows]![0]!);
  for (let r = 0; r < rows; r++)
    for (let i = 0; i < parts; i++) {
      const k = (i + 1) % parts;
      const [a, b] = [points[r]![i]!, points[r]![k]!];
      const [d, e] = [points[r + 1]![i]!, points[r + 1]![k]!];
      if (r % 2) {
        flat(to, a, d, e, paint);
        flat(to, a, e, b, paint);
      } else {
        flat(to, a, d, b, paint);
        flat(to, b, d, e, paint);
      }
    }
}

/** A small plain stone set upright. The simplest form has three sides, for wide fields. */
export function upright(
  to: Builder,
  [x, y, z]: Place,
  { high, wide, thick }: { high: number; wide: number; thick: number },
  turn: number,
  lean: number,
  paint: Paint,
  sides: 3 | 4,
) {
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  const at = (u: number, v: number, up: number): Place => [
    x + u * cos - v * sin + lean * up * cos,
    y + up,
    z + u * sin + v * cos + lean * up * 0.4 * sin,
  ];
  const foot: Point[] =
    sides === 3
      ? [
          [-wide / 2, -thick / 2],
          [wide / 2, -thick / 2],
          [0, thick / 2],
        ]
      : [
          [-wide / 2, -thick / 2],
          [wide / 2, -thick / 2],
          [wide / 2, thick / 2],
          [-wide / 2, thick / 2],
        ];
  if (sides === 3) {
    // Its upper end is an edge, not a tip.
    const [a, b, c] = foot.map((p) => at(...p, -0.05)) as [Place, Place, Place];
    const [l, r] = [at(-wide * 0.3, 0, high * 0.9), at(wide * 0.33, 0, high)];
    flat(to, a, l, b, paint);
    flat(to, b, l, r, paint);
    flat(to, b, r, c, paint);
    flat(to, c, l, a, paint);
    flat(to, c, r, l, paint);
    return;
  }
  const top = foot.map(([u, v], i): Place => at(u * 0.72, v * 0.6, high * (i % 3 ? 0.86 : 1)));
  foot.forEach((p, i) => {
    const k = (i + 1) % 4;
    const [a, b] = [at(...p, -0.05), at(...foot[k]!, -0.05)];
    flat(to, a, top[i]!, b, paint);
    flat(to, b, top[i]!, top[k]!, paint);
  });
  flat(to, top[0]!, top[2]!, top[1]!, paint);
  flat(to, top[0]!, top[3]!, top[2]!, paint);
}
