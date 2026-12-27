import { Vector3, type Object3D } from "three";
import type { Vec3 } from "../../../core/space.ts";
import { createTrail, type Ribbon } from "./ribbons.ts";

// The light that stays behind the drone at the second and the third speed: from its battery, its guards and its red lights.

/** Each begins at a place of the drone, in the metres of its shape. */
const RIBBONS: (Ribbon & { from: [x: number, y: number, z: number] })[] = [
  { from: [0, 0.03, -0.3], wide: 0.2, bright: 0.34, long: 5.2 },
  { from: [0.44, 0, -0.215], wide: 0.06, bright: 0.85, long: 4.6 },
  { from: [-0.44, 0, -0.215], wide: 0.06, bright: 0.85, long: 4.6 },
  { from: [0.25, 0, -0.42], wide: 0.1, bright: 1.1, long: 5.6 },
  { from: [-0.25, 0, -0.42], wide: 0.1, bright: 1.1, long: 5.6 },
];

/** At the third speed they are so much longer. */
const LONGER = 0.7;

export function createOwnTrail(drone: Object3D) {
  const trail = createTrail(RIBBONS, { wide: 1.2, long: 9, lines: 0.2 }, 0.42);
  const from = RIBBONS.map((one) => new Vector3(...one.from));
  return {
    ...trail,
    frame(
      at: Vec3,
      { trail: shines, hot }: { trail: number; hot: number },
      ground: (x: number, z: number) => number,
    ) {
      trail.frame(
        at,
        shines,
        (i, to) => to.copy(from[i]!).applyMatrix4(drone.matrixWorld),
        ground,
        { hot, stretch: 1 + hot * LONGER },
      );
    },
  };
}
