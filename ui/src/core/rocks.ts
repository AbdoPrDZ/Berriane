// Boulders on the rocky ground of the ksar. The areas are real, the single stones are not.

import { chanceOf } from "./chance.ts";
import type { Ground } from "./ground.ts";
import { boxOf, inside, type Point } from "./shapes.ts";

export interface Rock {
  x: number;
  y: number;
  z: number;
  size: [number, number, number];
  turn: number;
}

export function placeRocks(
  areas: { shapes: Point[][][] }[],
  ground: Ground,
  isFree: (p: Point) => boolean,
): Rock[] {
  const rocks: Rock[] = [];
  areas.forEach(({ shapes }, a) => {
    for (const [outer, ...holes] of shapes) {
      const box = boxOf(outer!);
      const chance = chanceOf(977 + a);
      const step = 2.6;
      for (let x = box.x0; x < box.x1; x += step)
        for (let z = box.z0; z < box.z1; z += step) {
          const p: Point = [x + chance() * step, z + chance() * step];
          const [odds, size, wide, turn] = [chance(), chance(), chance(), chance()];
          if (!inside(p, outer!) || holes.some((hole) => inside(p, hole)) || !isFree(p)) continue;
          const steep = 1 - ground.up(p[0], p[1], 3)[1];
          if (odds > 0.3 + steep * 5) continue;
          // Few large ones between many small ones.
          const s = 0.3 + size ** 3 * 1.5;
          rocks.push({
            x: p[0],
            z: p[1],
            y: ground.at(...p) - s * 0.18,
            size: [s * (0.9 + wide * 0.7), s * (0.5 + chance() * 0.35), s],
            turn: turn * Math.PI * 2,
          });
        }
    }
  });
  return rocks;
}
