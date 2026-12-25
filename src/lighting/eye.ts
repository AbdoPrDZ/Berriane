// The eye gets used to a dark alley. Without this the shade between high walls would look black.

import { fromHalf, SHADE_BASE } from "../core/half.ts";
import { ZONES, type Zone } from "./frames.ts";

/** The pictures of the light, as the materials use them: one layer after the other. */
export interface Pictures {
  shade: ArrayLike<number>;
  around: ArrayLike<number>;
}

/** Metres ahead of the visitor that count. */
const AHEAD = [0, 3, 7, 12];
/** How much brighter the darkest place is shown. */
const MOST = 1.75;

const ease = (from: number, to: number, value: number) => {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

/** How much light there is around a visitor, from 0 to 1. `way` is where they look, on the map. */
export function brightness(
  [x, y, z]: readonly [number, number, number],
  [wayX, wayZ]: readonly [number, number],
  { shade, around }: Pictures,
): number {
  let [sum, count] = [0, 0];
  for (const ahead of AHEAD) {
    const [px, pz] = [x + wayX * ahead, z + wayZ * ahead];
    const k = (Object.keys(ZONES) as Zone[]).findIndex((name) => {
      const { x0, z0, nx, nz, step } = ZONES[name];
      return px > x0 && pz > z0 && px < x0 + nx * step && pz < z0 + nz * step;
    });
    if (k < 0) return 1;
    const { x0, z0, nx, nz, step } = Object.values(ZONES)[k]!;
    const [i, j] = [Math.floor((px - x0) / step / 2), Math.floor((pz - z0) / step / 2)];
    const at = ((k * nz * nx) / 4 + j * (nx / 2) + i) * 4;
    const floor = around[at + 1]! / 2 + SHADE_BASE;
    // A house, or a roof over the visitor.
    if (floor > y + 0.4) {
      if (ahead) break;
      count++;
      continue;
    }
    const up = Math.min(1, (y - floor) / Math.max(around[at + 2]! / 8, 0.5));
    const open = around[at]! / 255;
    const point = (k * nz * nx + j * 2 * nx + i * 2) * 2;
    const [limit, ground] = [fromHalf(shade[point]!), fromHalf(shade[point + 1]!)];
    const sunny = ground + 1 > limit ? 1 : 0;
    sum += Math.max(0.4 * open + 0.6 * sunny, up * up);
    count++;
  }
  return sum / count;
}

/** How much brighter than in the open the picture is shown. */
export const adapted = (light: number) => 1 + (MOST - 1) * (1 - ease(0.08, 0.55, light));
