// Where the eye of the visitor is and where it looks, and the way from one view to another.

import { clamp, mix, soft, turnBetween } from "../core/space.ts";
import type { Orbit, Vec } from "./orbit.ts";
import { eyeOf } from "./orbit.ts";

export interface Pose {
  eye: Vec;
  /** Direction of view, from north towards east. */
  turn: number;
  /** How far down the eye looks. */
  tilt: number;
  lean: number;
  /** Degrees of the picture from top to bottom. */
  wide: number;
}

/** What the visitor asks for at the moment. All numbers are from -1 to 1. */
export interface Wish {
  ahead: number;
  right: number;
  up: number;
  turn: number;
  tilt: number;
  /** For as long as it is held. */
  fast: boolean;
  /** Pressed just now, once for each press. */
  faster: boolean;
  jump: boolean;
}

export const RAD = Math.PI / 180;

/** The view of somebody who looks at the town from outside. */
export function poseOf(
  orbit: Orbit,
  wide: number,
  heights: (x: number, z: number) => number,
): Pose {
  const { eye, to } = eyeOf(orbit, heights);
  const flat = Math.hypot(to[0] - eye[0], to[2] - eye[2]);
  return { eye, turn: orbit.turn, tilt: Math.atan2(eye[1] - to[1], flat), lean: 0, wide };
}

/** The direction from the eye through a point of the picture: `right` and `up` from its middle, 1 is its upper edge. */
export function rayOf({ turn, tilt, wide }: Pose, right: number, up: number): Vec {
  const tall = Math.tan((wide * RAD) / 2);
  const [s, c] = [right * tall, up * tall];
  // Straight ahead, and upright to it.
  const [flat, down] = [Math.cos(tilt), Math.sin(tilt)];
  const ahead = flat + c * down;
  const way: Vec = [
    Math.sin(turn) * ahead + Math.cos(turn) * s,
    -down + c * flat,
    -Math.cos(turn) * ahead + Math.sin(turn) * s,
  ];
  const long = Math.hypot(...way);
  return [way[0] / long, way[1] / long, way[2] / long];
}

/**
 * A view between two others. The visitor first gets above the place and then goes down to it, or the other way round, so they do
 * not fly through houses. `over` is the height that is safe on the way.
 */
export function mixed(from: Pose, to: Pose, share: number, over = -Infinity): Pose {
  const [a, b] = [from.eye[1], to.eye[1]];
  const top = Math.max(a, b, over);
  const [early, late] = [soft(share * 1.5), soft(share * 1.5 - 0.5)];
  const arches = top > a && top > b;
  const flat = arches ? soft(share * 1.6 - 0.3) : b < a ? early : late;
  const [rise, fall] = arches ? [soft(share * 2.4), soft(share * 2.4 - 1.4)] : [early, late];
  const even = soft(share);
  return {
    eye: [
      mix(from.eye[0], to.eye[0], flat),
      a + (top - a) * rise - (top - b) * fall,
      mix(from.eye[2], to.eye[2], flat),
    ],
    turn: from.turn + turnBetween(from.turn, to.turn) * even,
    tilt: mix(from.tilt, to.tilt, b < a ? late : even),
    lean: mix(from.lean, to.lean, even),
    wide: mix(from.wide, to.wide, even),
  };
}

/** Metres above the ground at which nothing stands in the way: the highest minaret has about 34. */
const FREE = 40;
/** Shorter ways, in metres, need no height. */
const SHORT = 12;

/** The height at which one can fly from one place to the other. */
export function heightOver(from: Pose, to: Pose, heights: (x: number, z: number) => number) {
  const [[x0, , z0], [x1, , z1]] = [from.eye, to.eye];
  const far = Math.hypot(x1 - x0, z1 - z0);
  if (far < SHORT) return -Infinity;
  const parts = Math.ceil(far / 15);
  let top = -Infinity;
  for (let i = 0; i <= parts; i++)
    top = Math.max(top, heights(mix(x0, x1, i / parts), mix(z0, z1, i / parts)));
  return top + FREE;
}

/** Seconds from one view to another. */
export function timeBetween(from: Pose, to: Pose, over = -Infinity) {
  const [a, b] = [from.eye[1], to.eye[1]];
  const top = Math.max(a, b, over);
  const far = Math.hypot(to.eye[0] - from.eye[0], 2 * top - a - b, to.eye[2] - from.eye[2]);
  return clamp(0.9 + far / 400, 0.9, 2.6);
}
