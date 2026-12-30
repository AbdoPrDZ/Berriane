// What is only seen of the drone in the air: it rises when it starts, and is never quite still. Where it is and how it leans comes from
// src/player/.

import type { Vec3 } from "../../core/space.ts";
import { HOVER, type Standing } from "../../player/player.ts";

/** Seconds in which the propellers get to their full speed. It rises with them, from so far over the ground, in metres. */
const STARTS = 0.9;
const STANDS = 0.08;
/** A longer way than this between two pictures is a teleport. */
const JUMP = 10;

const smooth = (part: number) => part * part * (3 - 2 * part);

export function createFlight() {
  const at = { x: NaN, y: NaN, z: NaN };
  let [power, bobs, nose, side] = [0, 0, 0, 0];
  return {
    /** The middle of the drone. */
    at: at as Readonly<Vec3>,
    /** How fast the propellers turn, from 0 to 1. */
    get power() {
      return power;
    },
    /** How far the nose looks down, in radians. */
    get nose() {
      return nose;
    },
    /** How far the right side hangs down, in radians. */
    get side() {
      return side;
    },
    /** `calm` is for visitors who want little movement: then it hangs still and level. */
    frame({ at: to, pitch, roll }: Standing, calm: boolean, seconds: number) {
      const isNew = !(Math.hypot(to.x - at.x, to.y - at.y, to.z - at.z) < JUMP);
      if (isNew) power = 0;
      power = calm ? 1 : Math.min(1, power + seconds / STARTS);
      if (!calm) bobs += seconds;
      const bob = calm ? 0 : Math.sin(bobs * 1.9) * 0.028 + Math.sin(bobs * 3.1) * 0.01;
      const rises = smooth(power);
      at.x = to.x;
      at.y = to.y - (HOVER - STANDS) * (1 - rises) + bob * rises;
      at.z = to.z;
      [nose, side] = calm ? [0, 0] : [-pitch, -roll];
    },
  };
}
