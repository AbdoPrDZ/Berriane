// What the houses hide from a visitor. From the eye, rays run out over a map of roof heights in all directions. What lies
// below the highest roof before it, on every ray, cannot be seen and need not be drawn.

import type { Frame } from "./cover.ts";
import type { House } from "./houses.ts";
import type { Box, Point } from "./shapes.ts";

/** How high nothing can be seen through: the roof where a house fills the whole cell, the ground elsewhere. */
export interface Roofs {
  frame: Frame;
  /** Centimetres above `LOWEST`, two by two. */
  heights: Uint16Array;
}

const UNIT = 0.02;
const LOWEST = 300;
/** Points along the side of a cell that a house has to cover. */
const FINE = 4;
/** So much lower than the terrace: steps and sills in the roof. */
const ROOF = 0.8;
/** So much lower than the ground: far away it is drawn with fewer corners. */
const LAND = 1;

export function roofsOf(
  frame: Frame,
  at: (x: number, z: number) => number,
  houses: Iterable<Pick<House, "ring" | "roof">>,
): Roofs {
  const { x0, z0, step, nx, nz } = frame;
  const covered = new Uint8Array(nx * nz);
  const low = new Float32Array(nx * nz).fill(Infinity);
  const fine = step / FINE;
  for (const { ring, roof } of houses)
    eachInside(ring, { x0, z0, step: fine, nx: nx * FINE, nz: nz * FINE }, (i, j) => {
      const cell = Math.floor(j / FINE) * nx + Math.floor(i / FINE);
      covered[cell]!++;
      low[cell] = Math.min(low[cell]!, roof);
    });
  const heights = new Uint16Array(nx * nz);
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++) {
      const cell = j * nx + i;
      const land = at(x0 + (i + 0.5) * step, z0 + (j + 0.5) * step) - LAND;
      const roof = covered[cell]! >= FINE * FINE ? low[cell]! - ROOF : -Infinity;
      heights[cell] = Math.max(0, (Math.max(land, roof) - LOWEST) / UNIT);
    }
  return { frame, heights };
}

/** The points of a grid that lie in an outline, row by row. */
function eachInside(
  ring: Point[],
  { x0, z0, step, nx, nz }: Frame,
  visit: (i: number, j: number) => void,
) {
  let [from, to] = [Infinity, -Infinity];
  for (const [, z] of ring) [from, to] = [Math.min(from, z), Math.max(to, z)];
  const rowOf = (z: number) => (z - z0) / step - 0.5;
  const last = Math.min(nz - 1, Math.floor(rowOf(to)));
  for (let j = Math.max(0, Math.ceil(rowOf(from))); j <= last; j++) {
    const z = z0 + (j + 0.5) * step;
    const cuts: number[] = [];
    ring.forEach((a, k) => {
      const b = ring[(k + 1) % ring.length]!;
      if (a[1] > z !== b[1] > z) cuts.push(a[0] + ((z - a[1]) / (b[1] - a[1])) * (b[0] - a[0]));
    });
    cuts.sort((a, b) => a - b);
    for (let k = 0; k + 1 < cuts.length; k += 2) {
      const end = Math.min(nx - 1, Math.floor((cuts[k + 1]! - x0) / step - 0.5));
      for (let i = Math.max(0, Math.ceil((cuts[k]! - x0) / step - 0.5)); i <= end; i++) visit(i, j);
    }
  }
}

/** The space something fills: its place on the map, and its highest point. */
export interface Extent extends Box {
  top: number;
}

/** Rays around the eye. The gap between two of them is about as wide as three points of a large screen. */
const RAYS = 2048;
/** Metres from the eye at which the highest roof so far is written down. What begins behind one of them is compared with it. */
const RINGS = [14, 22, 34, 50, 72, 100, 140, 190, 260, 360, 480];
/** So far from the eye the rays begin, and the step to the next place on them, as a share of the way so far. */
const START = 3;
const SHARE = 0.04;
/** So far above the ground hardly anything is hidden. */
const HIGH = 45;

export class Horizon {
  /** Rises of the highest roofs, ring by ring. */
  private readonly rises = new Float32Array(RAYS * RINGS.length);
  private eye = { x: 0, y: 0, z: 0 };
  /** Whether anything can be hidden from there. */
  private on = false;
  private readonly roofs: Roofs;
  private readonly ways: Float32Array;
  private readonly stops: { far: number; ring: number }[] = [];

  constructor(roofs: Roofs) {
    this.roofs = roofs;
    this.ways = Float32Array.from({ length: RAYS * 2 }, (_, i) => {
      const turn = ((i >> 1) / RAYS) * 2 * Math.PI - Math.PI;
      return i % 2 ? Math.sin(turn) : Math.cos(turn);
    });
    let ring = 0;
    for (let far = START; ring < RINGS.length; far += Math.max(1, far * SHARE)) {
      while (ring < RINGS.length && far > RINGS[ring]!) ring++;
      if (ring < RINGS.length) this.stops.push({ far, ring });
    }
  }

  /** Sends the rays out from a new place. */
  look(x: number, y: number, z: number) {
    this.eye = { x, y, z };
    const { frame, heights } = this.roofs;
    const { x0, z0, step, nx, nz } = frame;
    const own = cellIn(frame, x, z);
    const above = own < 0 ? Infinity : y - heights[own]! * UNIT - LOWEST;
    // Inside of a house everything would be hidden. Only somebody who flies gets there, for a moment.
    this.on = above > 0 && above < HIGH;
    if (!this.on) return;
    const { rises, ways, stops } = this;
    const [u, v] = [(x - x0) / step, (z - z0) / step];
    // The rise from the eye, for heights as they are stored.
    const down = (LOWEST - y) / UNIT;
    for (let ray = 0; ray < RAYS; ray++) {
      const [wx, wz] = [ways[ray * 2]! / step, ways[ray * 2 + 1]! / step];
      let most = -Infinity;
      let ring = 0;
      for (const stop of stops) {
        while (ring < stop.ring) rises[ring++ * RAYS + ray] = most;
        const [i, j] = [Math.floor(u + wx * stop.far), Math.floor(v + wz * stop.far)];
        if (i < 0 || j < 0 || i >= nx || j >= nz) break;
        const rise = ((heights[j * nx + i]! + down) * UNIT) / stop.far;
        if (rise > most) most = rise;
      }
      while (ring < RINGS.length) rises[ring++ * RAYS + ray] = most;
    }
  }

  /** Whether nothing of what lies in this space can be seen. */
  hides({ x0, z0, x1, z1, top }: Extent): boolean {
    if (!this.on) return false;
    const { x, y, z } = this.eye;
    const dx = Math.max(x0 - x, 0, x - x1);
    const dz = Math.max(z0 - z, 0, z - z1);
    const near = Math.hypot(dx, dz);
    let ring = RINGS.length - 1;
    while (ring >= 0 && RINGS[ring]! > near) ring--;
    if (ring < 0) return false;
    const far = Math.hypot(
      Math.max(Math.abs(x0 - x), Math.abs(x1 - x)),
      Math.max(Math.abs(z0 - z), Math.abs(z1 - z)),
    );
    const rise = (top - y) / (top > y ? near : far);
    // The rays from one side of it to the other. It lies at one side of the eye, so it is less than half a turn wide.
    const middle = Math.atan2((z0 + z1) / 2 - z, (x0 + x1) / 2 - x);
    let [left, right] = [0, 0];
    for (const [cx, cz] of [
      [x0, z0],
      [x1, z0],
      [x0, z1],
      [x1, z1],
    ] as const) {
      let turn = Math.atan2(cz - z, cx - x) - middle;
      if (turn > Math.PI) turn -= 2 * Math.PI;
      if (turn < -Math.PI) turn += 2 * Math.PI;
      left = Math.min(left, turn);
      right = Math.max(right, turn);
    }
    const rayOf = (turn: number) => ((middle + turn + Math.PI) / (2 * Math.PI)) * RAYS;
    const from = ring * RAYS;
    for (let ray = Math.floor(rayOf(left)); ray <= Math.ceil(rayOf(right)); ray++)
      if (this.rises[from + ((ray + RAYS) % RAYS)]! < rise) return false;
    return true;
  }
}

function cellIn({ x0, z0, step, nx, nz }: Frame, x: number, z: number): number {
  const [i, j] = [Math.floor((x - x0) / step), Math.floor((z - z0) / step)];
  return i < 0 || j < 0 || i >= nx || j >= nz ? -1 : j * nx + i;
}
