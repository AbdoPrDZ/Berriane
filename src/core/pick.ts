// Finds what lies under the mouse.

import { inside, type Point } from "./shapes.ts";

export type Vec3 = [x: number, y: number, z: number];

/** Something that stands on some pieces of ground up to a height. */
export interface Target {
  id: string;
  ground: Point[][];
  top?: number | undefined;
}

/** Metres that a ray is followed. */
const FAR = 6000;
/** Metres beside a small thing that still count, for each metre it is away. */
const NEARLY = 0.004;

/**
 * The thing that a ray from `eye` meets first. `land` is the height of the ground: what lies behind a hill is not met. A ray that
 * just misses a small thing takes it all the same, because a finger is not a needle.
 */
export function pick(
  eye: Vec3,
  way: Vec3,
  targets: readonly Target[],
  land: (x: number, z: number) => number,
): string | undefined {
  const end = groundAt(eye, way, land);
  let best: { id: string; far: number } | undefined;
  for (const { id, ground, top } of targets) {
    if (top === undefined) continue;
    for (const ring of ground) {
      const far = meets(eye, way, ring, top, land);
      if (far !== undefined && far < end + 3 && far < (best?.far ?? Infinity)) best = { id, far };
    }
  }
  if (best || end === Infinity) return best?.id;
  const at: Point = [eye[0] + way[0] * end, eye[2] + way[2] * end];
  let near = end * NEARLY + 1;
  let found: string | undefined;
  for (const { id, ground, top } of targets)
    if (top !== undefined)
      for (const ring of ground)
        for (const [x, z] of ring) {
          const off = Math.hypot(x - at[0], z - at[1]);
          if (off < near) [near, found] = [off, id];
        }
  return found;
}

/** How far a ray goes until it meets the ground. */
export function groundAt(eye: Vec3, way: Vec3, land: (x: number, z: number) => number): number {
  let before = 0;
  for (let far = 2; far < FAR; far += Math.max(2, far * 0.02)) {
    const above = eye[1] + way[1] * far - land(eye[0] + way[0] * far, eye[2] + way[2] * far);
    if (above < 0) {
      let [low, high] = [before, far];
      for (let i = 0; i < 12; i++) {
        const middle = (low + high) / 2;
        const y = eye[1] + way[1] * middle;
        if (y < land(eye[0] + way[0] * middle, eye[2] + way[2] * middle)) high = middle;
        else low = middle;
      }
      return high;
    }
    before = far;
  }
  return Infinity;
}

/** How far a ray goes until it meets a piece of ground with everything up to `top` on it. */
function meets(
  eye: Vec3,
  way: Vec3,
  ring: Point[],
  top: number,
  land: (x: number, z: number) => number,
): number | undefined {
  let first: number | undefined;
  const take = (far: number) => {
    if (far > 0 && far < (first ?? Infinity)) first = far;
  };
  if (way[1] < 0) {
    const far = (top - eye[1]) / way[1];
    if (inside([eye[0] + way[0] * far, eye[2] + way[2] * far], ring)) take(far);
  }
  ring.forEach(([ax, az], i) => {
    const [bx, bz] = ring[(i + 1) % ring.length]!;
    const [dx, dz] = [bx - ax, bz - az];
    const cross = way[0] * dz - way[2] * dx;
    if (Math.abs(cross) < 1e-9) return;
    const far = ((ax - eye[0]) * dz - (az - eye[2]) * dx) / cross;
    const along = ((ax - eye[0]) * way[2] - (az - eye[2]) * way[0]) / cross;
    const y = eye[1] + way[1] * far;
    if (along >= 0 && along <= 1 && y <= top && y >= land(ax + dx * along, az + dz * along) - 1)
      take(far);
  });
  return first;
}
