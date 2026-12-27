// Works out light before anything is drawn: up to which height a place lies in the shade, how much of the sky it sees,
// and how much sunlit ground is near it. The town is a picture of heights here. Lines run over it away from the sun, so
// each point is visited only once.

import type { Frame } from "./cover.ts";
import type { Point } from "./shapes.ts";

export interface Heights {
  frame: Frame;
  /** What one stands on at each point: ground, or the roof above it. */
  floor: Float32Array;
  /** What stands in the way of the light: also thin things like the walls around a terrace. */
  tops: Float32Array;
}

/** Puts the crowns of plants into the picture. They stand in the way of the light, but nobody stands on them. */
export function shadeTrees(
  { frame, tops }: Heights,
  crowns: Iterable<{ at: Point; top: number; wide: number }>,
) {
  const { nx, nz, step, x0, z0 } = frame;
  for (const { at, top, wide } of crowns) {
    const reach = Math.max(wide, step * 0.75);
    const [u, v] = [(at[0] - x0) / step - 0.5, (at[1] - z0) / step - 0.5];
    const r = reach / step;
    for (let j = Math.max(0, Math.ceil(v - r)); j <= Math.min(nz - 1, v + r); j++)
      for (let i = Math.max(0, Math.ceil(u - r)); i <= Math.min(nx - 1, u + r); i++) {
        const far = Math.hypot(i - u, j - v) / r;
        // Lower towards the edge, like the leaves.
        const y = top - 1.6 * far * far;
        const k = j * nx + i;
        if (far <= 1 && y > tops[k]!) tops[k] = y;
      }
  }
}

type Way = readonly [x: number, y: number, z: number];

/** The heights of the ground, before anything is built on it. */
export function groundHeights(frame: Frame, at: (x: number, z: number) => number): Heights {
  const { nx, nz, step, x0, z0 } = frame;
  const floor = new Float32Array(nx * nz);
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++)
      floor[j * nx + i] = at(x0 + (i + 0.5) * step, z0 + (j + 0.5) * step);
  return { frame, floor, tops: floor.slice() };
}

/** Puts triangles into the picture of heights. */
export function build(
  { frame, floor, tops }: Heights,
  position: ArrayLike<number>,
  index: ArrayLike<number>,
) {
  const { nx, nz, step, x0, z0 } = frame;
  const u = (k: number) => (position[index[k]! * 3]! - x0) / step - 0.5;
  const v = (k: number) => (position[index[k]! * 3 + 2]! - z0) / step - 0.5;
  const h = (k: number) => position[index[k]! * 3 + 1]!;
  const stamp = (a: number, b: number) => {
    // The upper edge of a wall can be thinner than a point of the picture.
    const [ax, az, ay, bx, bz, by] = [u(a), v(a), h(a), u(b), v(b), h(b)];
    const parts = Math.max(1, Math.ceil(Math.max(Math.abs(bx - ax), Math.abs(bz - az)) * 1.5));
    for (let s = 0; s <= parts; s++) {
      const t = s / parts;
      const [i, j] = [Math.round(ax + (bx - ax) * t), Math.round(az + (bz - az) * t)];
      if (i < 0 || j < 0 || i >= nx || j >= nz) continue;
      const at = j * nx + i;
      const y = ay + (by - ay) * t;
      // Only on its own roof: beside it, a wall would throw a shade on itself.
      if (y > tops[at]! && y < floor[at]! + 2.4) tops[at] = y;
    }
  };
  for (let k = 0; k < index.length; k += 3) {
    const [ax, az, ay] = [u(k), v(k), h(k)];
    const [bx, bz, by] = [u(k + 1), v(k + 1), h(k + 1)];
    const [cx, cz, cy] = [u(k + 2), v(k + 2), h(k + 2)];
    const i0 = Math.max(0, Math.ceil(Math.min(ax, bx, cx)));
    const i1 = Math.min(nx - 1, Math.floor(Math.max(ax, bx, cx)));
    const j0 = Math.max(0, Math.ceil(Math.min(az, bz, cz)));
    const j1 = Math.min(nz - 1, Math.floor(Math.max(az, bz, cz)));
    if (Math.max(ax, bx, cx) < 0 || Math.max(az, bz, cz) < 0) continue;
    if (Math.min(ax, bx, cx) > nx || Math.min(az, bz, cz) > nz) continue;
    const size = (bx - ax) * (cz - az) - (bz - az) * (cx - ax);
    if (Math.abs(size) > 1e-6)
      for (let j = j0; j <= j1; j++)
        for (let i = i0; i <= i1; i++) {
          const s = ((bx - i) * (cz - j) - (bz - j) * (cx - i)) / size;
          const t = ((cx - i) * (az - j) - (cz - j) * (ax - i)) / size;
          if (s < -1e-6 || t < -1e-6 || s + t > 1.000001) continue;
          const y = ay * s + by * t + cy * (1 - s - t);
          const at = j * nx + i;
          if (y > floor[at]!) floor[at] = y;
          if (y > tops[at]!) tops[at] = y;
        }
  }
  for (let k = 0; k < index.length; k += 3) {
    stamp(k, k + 1);
    stamp(k + 1, k + 2);
    stamp(k + 2, k);
  }
}

/** Two points this much apart in height have a wall between them. */
const WALL = 2.5;

/**
 * Rounds off the steps that the points of the picture leave at the edges of the shade. It never mixes across a wall: the
 * shade on a roof says nothing about the ground beside it.
 */
export function softened(
  { frame: { nx, nz }, floor, tops }: Heights,
  limit: Float32Array,
): Float32Array {
  const from = limit.map((value, i) => Math.max(value, floor[i]! - 1.5));
  const across = new Float32Array(limit.length);
  const pass = (source: Float32Array, to: Float32Array, step: number) => {
    for (let j = 0; j < nz; j++)
      for (let i = 0; i < nx; i++) {
        const at = j * nx + i;
        const [first, last] = step === 1 ? [i === 0, i === nx - 1] : [j === 0, j === nz - 1];
        const [own, top] = [source[at]!, tops[at]!];
        const before = first || Math.abs(tops[at - step]! - top) > WALL ? own : source[at - step]!;
        const after = last || Math.abs(tops[at + step]! - top) > WALL ? own : source[at + step]!;
        to[at] = (before + 2 * own + after) / 4;
      }
  };
  pass(from, across, 1);
  pass(across, from, nx);
  return from;
}

/** Runs over a picture along lines, starting on the side where `x`, `z` points to. */
function eachLine(
  { nx, nz, step }: Frame,
  [x, z]: readonly [number, number],
  /** Gets the number of the line, the point, and how many metres it lies behind the last one. */
  visit: (line: number, at: number, i: number, j: number) => void,
): { lines: number; far: number } {
  const alongX = Math.abs(x) >= Math.abs(z);
  const slope = alongX ? z / Math.abs(x) : x / Math.abs(z);
  const [long, wide] = alongX ? [nx, nz] : [nz, nx];
  const back = (alongX ? x : z) > 0;
  const shift = Math.max(0, Math.ceil(-slope * long));
  for (let n = 0; n < long; n++) {
    const main = back ? long - 1 - n : n;
    const aside = Math.round(slope * n) + shift;
    for (let m = 0; m < wide; m++) {
      const [i, j] = alongX ? [main, m] : [m, main];
      visit(m + aside, j * nx + i, i, j);
    }
  }
  return {
    lines: wide + Math.ceil(Math.abs(slope) * long) + 2,
    far: step * Math.hypot(1, slope),
  };
}

const lineCount = ({ nx, nz }: Frame) => 2 * (nx + nz) + 8;

/**
 * Up to which height each point is in the shade. `outside` says it for a place before the first point of a line, so that
 * hills and houses beyond the edge count too.
 */
export function shadeOf(
  { frame, tops }: Heights,
  [x, y, z]: Way,
  outside: (x: number, z: number) => number = () => -1e4,
): Float32Array {
  const limit = new Float32Array(frame.nx * frame.nz);
  const shade = new Float32Array(lineCount(frame)).fill(NaN);
  const flat = Math.hypot(x, z);
  const slope = Math.min(Math.abs(x), Math.abs(z)) / Math.max(Math.abs(x), Math.abs(z), 1e-9);
  const drop = (frame.step * Math.hypot(1, slope) * y) / Math.max(flat, 1e-9);
  eachLine(frame, [x, z], (line, at, i, j) => {
    let here = shade[line]!;
    here =
      here !== here
        ? outside(frame.x0 + (i + 0.5) * frame.step, frame.z0 + (j + 0.5) * frame.step)
        : here - drop;
    limit[at] = here;
    const top = tops[at]!;
    shade[line] = top > here ? top : here;
  });
  return limit;
}

/** What `skyAround` finds for each point: how much sky, from 0 to 1, and how high the surroundings rise above it. */
export interface Around {
  sky: Float32Array;
  rise: Float32Array;
}

/** How much of the sky each point sees, looked at in so many directions. */
export function skyAround({ frame, floor, tops }: Heights, directions = 16): Around {
  const count = frame.nx * frame.nz;
  const sky = new Float32Array(count);
  const rise = new Float32Array(count);
  const lines = lineCount(frame);
  const DEEP = 24;
  // For each line the points that can still be a horizon: how far along, and how high.
  const far = new Float32Array(lines * DEEP);
  const high = new Float32Array(lines * DEEP);
  const filled = new Uint8Array(lines);
  const been = new Float32Array(lines);
  for (let d = 0; d < directions; d++) {
    const turn = ((d + 0.35) / directions) * 2 * Math.PI;
    const way = [Math.sin(turn), Math.cos(turn)] as const;
    const slope =
      Math.min(Math.abs(way[0]), Math.abs(way[1])) / Math.max(Math.abs(way[0]), Math.abs(way[1]));
    const step = frame.step * Math.hypot(1, slope);
    filled.fill(0);
    been.fill(0);
    eachLine(frame, way, (line, at) => {
      const here = (been[line]! += step);
      const base = line * DEEP;
      const eye = floor[at]!;
      let size = filled[line]!;
      let steep = 0;
      let top = 0;
      for (let k = size - 1; k >= 0; k--) {
        const over = high[base + k]! - eye;
        const lean = over / (here - far[base + k]!);
        if (lean > steep) {
          steep = lean;
          top = over;
        } else if (steep > 0) break;
      }
      // Seen from level ground, a horizon at this angle hides sin² of the light.
      sky[at]! += 1 - (steep * steep) / (1 + steep * steep);
      rise[at]! += top;
      // Points that lie under the line from the new one to an older one will never be a horizon again.
      const y = tops[at]!;
      while (size >= 2) {
        const [f1, h1] = [far[base + size - 1]!, high[base + size - 1]!];
        const [f0, h0] = [far[base + size - 2]!, high[base + size - 2]!];
        if ((h1 - h0) * (here - f0) > (y - h0) * (f1 - f0)) break;
        size--;
      }
      if (size === 1 && y >= high[base]!) size = 0;
      if (size === DEEP) {
        // The furthest point goes. Nearer ones matter more.
        far.copyWithin(base, base + 1, base + DEEP);
        high.copyWithin(base, base + 1, base + DEEP);
        size--;
      }
      far[base + size] = here;
      high[base + size] = y;
      filled[line] = size + 1;
    });
  }
  for (let at = 0; at < count; at++) {
    sky[at]! /= directions;
    rise[at]! /= directions;
  }
  return { sky, rise };
}

/** The share of sunlit ground around each point, from 0 to 1, within so many metres. */
export function sunnyAround({ frame, floor }: Heights, limit: Float32Array, reach: number) {
  const { nx, nz, step } = frame;
  const r = Math.max(1, Math.round(reach / step));
  const sunny = Float32Array.from(floor, (y, i) => (y > limit[i]! ? 1 : 0));
  const row = new Float32Array(Math.max(nx, nz));
  const blur = (count: number, start: number, stride: number) => {
    let sum = 0;
    for (let i = 0; i < Math.min(r, count); i++) sum += sunny[start + i * stride]!;
    for (let i = 0; i < count; i++) {
      if (i + r < count) sum += sunny[start + (i + r) * stride]!;
      if (i - r - 1 >= 0) sum -= sunny[start + (i - r - 1) * stride]!;
      row[i] = sum / (Math.min(count - 1, i + r) - Math.max(0, i - r) + 1);
    }
    for (let i = 0; i < count; i++) sunny[start + i * stride] = row[i]!;
  };
  for (let j = 0; j < nz; j++) blur(nx, j * nx, 1);
  for (let i = 0; i < nx; i++) blur(nz, i, nx);
  return sunny;
}
