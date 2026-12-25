// Free flight over the town and between its houses.

import type { Point } from "../core/shapes.ts";
import { clamp, ease } from "../core/space.ts";
import type { Paths } from "../core/walk.ts";
import { CLEAR, LIMITS, type Vec } from "./orbit.ts";
import type { Pose, Wish } from "./pose.ts";

export interface Flying {
  eye: Vec;
  turn: number;
  tilt: number;
  /** Metres a second towards the east, up and towards the south. */
  speed: Vec;
}

const WIDE = 52;
/** How far the eye stays away from walls and roofs. */
const APART = 0.8;
const HIGHEST = 2600;
/** How far up and down somebody can look, in radians. */
export const STEEPEST = { up: -1.3, down: 1.45 };

export function flown(now: Flying, wish: Wish, paths: Paths, time: number): Flying {
  const turn = now.turn + wish.turn * time * 1.5;
  const tilt = clamp(now.tilt + wish.tilt * time * 1.1, STEEPEST.up, STEEPEST.down);
  const [x, y, z] = now.eye;
  const high = Math.max(0, y - paths.ground.at(x, z));
  // Near the ground a few metres are far, and high above a hundred are not.
  const most = clamp(high * 0.8, 7, 260) * (wish.fast ? 2.5 : 1);
  const [s, c] = [Math.sin(turn), Math.cos(turn)];
  const [level, fall] = [Math.cos(tilt), Math.sin(tilt)];
  const goal: Vec = [
    (wish.ahead * level * s + wish.right * c) * most,
    (wish.up - wish.ahead * fall) * most,
    (wish.right * s - wish.ahead * level * c) * most,
  ];
  const share = ease(5, time);
  const speed = now.speed.map((v, i) => v + (goal[i]! - v) * share) as Vec;

  // Walls stop somebody who comes from the side, roofs somebody who comes from above.
  const to: Point = [x + speed[0] * time, z + speed[2] * time];
  const body = { radius: APART, low: y - APART, high: y + APART };
  const [nx, nz] = paths.walls.slide([x, z], to, body, () => true);
  const out = Math.hypot(nx, nz) / LIMITS.reach;
  const place: Point = out > 1 ? [nx / out, nz / out] : [nx, nz];
  const least = Math.max(paths.ground.at(...place) + CLEAR / 2, paths.walls.over(place) + APART);
  const ny = clamp(y + speed[1] * time, least, HIGHEST);
  return { eye: [place[0], ny, place[1]], turn, tilt, speed };
}

export const flightRests = ({ speed }: Flying) => Math.hypot(...speed) < 0.02;

export const poseOfFlight = ({ eye, turn, tilt }: Flying): Pose => ({
  eye,
  turn,
  tilt,
  lean: 0,
  wide: WIDE,
});

/** Begins to fly where the visitor is, but not in a wall. */
export function startFlight({ eye: [x, y, z], turn, tilt }: Pose, paths: Paths): Flying {
  const least = Math.max(paths.ground.at(x, z) + CLEAR, paths.walls.over([x, z]) + APART + 0.2);
  return {
    eye: [x, Math.max(y, least), z],
    turn,
    tilt: clamp(tilt, STEEPEST.up, STEEPEST.down),
    speed: [0, 0, 0],
  };
}
