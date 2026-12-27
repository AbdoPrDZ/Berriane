// The three pictures of the light: fine in the ksar, coarser around it, coarse for the whole valley.

import type { Frame } from "../core/cover.ts";

export const square = (x: number, z: number, wide: number, tall: number, step: number): Frame => ({
  x0: x - wide / 2,
  z0: z - tall / 2,
  step,
  nx: Math.round(wide / step),
  nz: Math.round(tall / step),
});

/** All with the same number of points, because they are layers of one picture. */
export const ZONES = {
  ksar: square(60, 30, 720, 860, 0.5),
  around: square(-150, 100, 2880, 3440, 2),
  valley: square(0, 0, 8640, 10320, 6),
} satisfies Record<string, Frame>;
export type Zone = keyof typeof ZONES;
