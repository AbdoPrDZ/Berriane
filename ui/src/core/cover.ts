// What covers the ground, as pictures of the map: streets, wadis, gardens, open places.

import type { Green } from "./ground.ts";
import { boxOf, inside, nearestOn, type Point } from "./shapes.ts";

export interface Frame {
  x0: number;
  z0: number;
  step: number;
  nx: number;
  nz: number;
}

/** Fine in the ksar, coarser in the whole town. */
export const FRAMES = {
  ksar: { x0: -300, z0: -400, step: 0.5, nx: 1440, nz: 1720 },
  town: { x0: -4104, z0: -4104, step: 3, nx: 2736, nz: 2736 },
} satisfies Record<string, Frame>;

/** Metres from an edge that one step of a picture stands for, at the most. */
export const EDGE = { street: 8, wadi: 24 };

/** Numbers of what lies in the ksar. */
export const KINDS = {
  none: 0,
  alley: 1,
  paved: 2,
  asphalt: 3,
  cemetery: 4,
  square: 5,
  rock: 6,
  pitch: 7,
  yard: 8,
} as const;

export interface CoverInput {
  streets: { kind: string; width: number; line: Point[]; paved?: boolean | undefined }[];
  wadis: { width: number; line: Point[] }[];
  open: { kind: string; shapes: Point[][][] }[];
  ring: Point[];
  green: Green;
}

/**
 * Four numbers for each point: how far inside a street, a wadi, and an asphalt road it lies (128 is the edge), and how
 * green it is.
 */
export function makeCover(frame: Frame, input: CoverInput): Uint8Array {
  const { nx, nz, step, x0, z0 } = frame;
  const cover = new Uint8Array(nx * nz * 4);
  const band = (line: Point[], width: number, most: number, channel: number) => {
    const reach = width / 2 + most;
    for (let i = 1; i < line.length; i++) {
      const [a, b] = [line[i - 1]!, line[i]!];
      const box = boxOf([a, b]);
      const c0 = Math.max(0, Math.floor((box.x0 - reach - x0) / step));
      const c1 = Math.min(nx - 1, Math.ceil((box.x1 + reach - x0) / step));
      const r0 = Math.max(0, Math.floor((box.z0 - reach - z0) / step));
      const r1 = Math.min(nz - 1, Math.ceil((box.z1 + reach - z0) / step));
      for (let r = r0; r <= r1; r++)
        for (let c = c0; c <= c1; c++) {
          const p: Point = [x0 + (c + 0.5) * step, z0 + (r + 0.5) * step];
          const deep = width / 2 - nearestOn(p, a, b).far;
          const value = Math.round((deep / most) * 127 + 128);
          const at = (r * nx + c) * 4 + channel;
          if (value > cover[at]!) cover[at] = Math.min(255, value);
        }
    }
  };
  for (const { line, width, kind } of input.streets) {
    band(line, width, EDGE.street, 0);
    if (
      kind !== "alley" &&
      kind !== "track" &&
      !(kind === "street" && inside(line[0]!, input.ring))
    )
      band(line, width, EDGE.street, 2);
  }
  for (const { line, width } of input.wadis) band(line, width, EDGE.wadi, 1);
  const { green } = input;
  for (let r = 0; r < nz; r++)
    for (let c = 0; c < nx; c++) {
      const u = (x0 + (c + 0.5) * step - green.x0) / green.step - 0.5;
      const v = (z0 + (r + 0.5) * step - green.z0) / green.step - 0.5;
      const [i, j] = [Math.floor(u), Math.floor(v)];
      if (i < 0 || j < 0 || i + 1 >= green.nx || j + 1 >= green.nz) continue;
      const [a, b] = [u - i, v - j];
      const at = j * green.nx + i;
      cover[(r * nx + c) * 4 + 3] =
        (green.cells[at]! * (1 - a) + green.cells[at + 1]! * a) * (1 - b) +
        (green.cells[at + green.nx]! * (1 - a) + green.cells[at + green.nx + 1]! * a) * b;
    }
  for (const { kind, shapes } of input.open)
    if (kind === "garden") fill(frame, shapes, (at) => (cover[at * 4 + 3] = 255));
  return cover;
}

/** Which kind of ground lies at each point of the ksar. */
export function makeKinds(frame: Frame, input: CoverInput): Uint8Array {
  const kinds = new Uint8Array(frame.nx * frame.nz);
  for (const { kind, shapes } of input.open)
    if (kind in KINDS) fill(frame, shapes, (at) => (kinds[at] = KINDS[kind as keyof typeof KINDS]));
  const { nx, nz, step, x0, z0 } = frame;
  const best = new Float32Array(nx * nz);
  for (const { kind, line, width, paved } of input.streets) {
    const own =
      kind === "alley" || kind === "street" ? (paved ? KINDS.paved : KINDS.alley) : KINDS.asphalt;
    for (let i = 1; i < line.length; i++) {
      const box = boxOf([line[i - 1]!, line[i]!]);
      const reach = width / 2 + 1;
      for (
        let r = Math.max(0, Math.floor((box.z0 - reach - z0) / step));
        r <= Math.min(nz - 1, (box.z1 + reach - z0) / step);
        r++
      )
        for (
          let c = Math.max(0, Math.floor((box.x0 - reach - x0) / step));
          c <= Math.min(nx - 1, (box.x1 + reach - x0) / step);
          c++
        ) {
          const p: Point = [x0 + (c + 0.5) * step, z0 + (r + 0.5) * step];
          const deep = reach - nearestOn(p, line[i - 1]!, line[i]!).far;
          if (deep <= best[r * nx + c]!) continue;
          best[r * nx + c] = deep;
          kinds[r * nx + c] = own;
        }
    }
  }
  // Streets end at the edge of a square: its paving goes on over them.
  for (const { kind, shapes } of input.open)
    if (kind === "square") fill(frame, shapes, (at) => (kinds[at] = KINDS.square));
  return kinds;
}

function fill({ x0, z0, step, nx, nz }: Frame, shapes: Point[][][], mark: (at: number) => void) {
  for (const [outer, ...holes] of shapes) {
    const box = boxOf(outer!);
    for (
      let r = Math.max(0, Math.floor((box.z0 - z0) / step));
      r <= Math.min(nz - 1, (box.z1 - z0) / step);
      r++
    )
      for (
        let c = Math.max(0, Math.floor((box.x0 - x0) / step));
        c <= Math.min(nx - 1, (box.x1 - x0) / step);
        c++
      ) {
        const p: Point = [x0 + (c + 0.5) * step, z0 + (r + 0.5) * step];
        if (inside(p, outer!) && !holes.some((hole) => inside(p, hole))) mark(r * nx + c);
      }
  }
}
