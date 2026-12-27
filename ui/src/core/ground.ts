import { fromSteps, toSteps, unpack } from "./pack.ts";

/** Heights in rows from north to south, `step` metres apart. */
export interface Grid {
  x0: number;
  z0: number;
  step: number;
  nx: number;
  nz: number;
  heights: Float32Array;
}

/** Heights are stored in steps of 2 cm above this. */
const LOWEST = 300;
const UNIT = 0.02;

export const storeHeights = ({ heights, nx }: Grid) =>
  toSteps(
    Uint16Array.from(heights, (h) => Math.round((h - LOWEST) / UNIT)),
    nx,
  );

const covers = ({ x0, z0, step, nx, nz }: Grid, x: number, z: number) =>
  x >= x0 && z >= z0 && x <= x0 + (nx - 1) * step && z <= z0 + (nz - 1) * step;

/** The height between four points of a grid. */
export function heightIn({ x0, z0, step, nx, nz, heights }: Grid, x: number, z: number): number {
  const u = Math.min(nx - 1.000001, Math.max(0, (x - x0) / step));
  const v = Math.min(nz - 1.000001, Math.max(0, (z - z0) / step));
  const i = Math.floor(u);
  const j = Math.floor(v);
  const [a, b] = [u - i, v - j];
  const at = j * nx + i;
  return (
    (heights[at]! * (1 - a) + heights[at + 1]! * a) * (1 - b) +
    (heights[at + nx]! * (1 - a) + heights[at + nx + 1]! * a) * b
  );
}

/** How green the land is, from 0 to 255, in cells of the satellite picture. */
export interface Green {
  x0: number;
  z0: number;
  step: number;
  nx: number;
  nz: number;
  cells: Uint8Array;
}

/** The ground everything stands on. Heights are metres above the sea. */
export class Ground {
  /** From the finest to the coarsest. */
  readonly grids: Grid[];
  readonly green: Green;

  constructor(grids: Grid[], green: Green) {
    this.grids = grids;
    this.green = green;
  }

  static from(file: Uint8Array): Ground {
    const { about, arrays } = unpack<{
      grids: Omit<Grid, "heights">[];
      green: Omit<Green, "cells">;
    }>(file);
    return new Ground(
      about.grids.map((grid, i) => ({
        ...grid,
        heights: Float32Array.from(
          fromSteps(arrays[`grid${i}`] as Uint16Array, grid.nx),
          (h) => h * UNIT + LOWEST,
        ),
      })),
      { ...about.green, cells: arrays.green as Uint8Array },
    );
  }

  at(x: number, z: number): number {
    const grid = this.grids.find((one) => covers(one, x, z)) ?? this.grids.at(-1)!;
    return heightIn(grid, x, z);
  }

  /** The direction that points away from the ground. */
  up(x: number, z: number, reach = 1): [number, number, number] {
    const dx = this.at(x - reach, z) - this.at(x + reach, z);
    const dz = this.at(x, z - reach) - this.at(x, z + reach);
    const long = Math.hypot(dx, 2 * reach, dz);
    return [dx / long, (2 * reach) / long, dz / long];
  }
}
