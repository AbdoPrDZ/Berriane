// How the drone hangs in the air. Where it goes comes from src/player/, which knows a visitor with feet. The drone flies over that
// place, leans into its way, and turns over in the third jump.

import { clamp, direction, ease, type Vec3 } from "../../core/space.ts";
import type { Motion } from "../../player/player.ts";

/** Metres over the feet: standing on the ground, and in the air. Low enough to go under every passage. */
const HIGH = { stands: 0.08, flies: 1.18 };
/** Seconds in which the propellers get to their full speed. It rises with them. */
const STARTS = 0.9;
/** How far it leans, in radians: for each metre per second, for each metre per second squared, and at most. */
const LEANS = { speed: 0.014, gains: 0.016, most: 0.62 };
/** Seconds in which it turns over. */
const TURNS = 0.62;
/** A longer way than this between two pictures is a teleport. */
const JUMP = 10;

interface Moved {
  /** The place of the feet, and the direction of the nose. */
  at: Vec3;
  heading: number;
  velocity: Readonly<Vec3>;
  motion: Motion;
  grounded: boolean;
  calm: boolean;
}

const smooth = (part: number) => part * part * (3 - 2 * part);

export function createFlight() {
  const at = { x: 0, y: NaN, z: 0 };
  let [power, bobs, turned] = [0, 0, 1];
  let [nose, side] = [0, 0];
  let [slowX, slowZ] = [0, 0];
  let wasFlip = false;
  return {
    /** The middle of the drone. */
    at: at as Readonly<Vec3>,
    /** How fast the propellers turn, from 0 to 1. */
    get power() {
      return power;
    },
    /** How far the nose looks down, in radians. */
    get nose() {
      return nose + smooth(turned) * Math.PI * 2;
    },
    /** How far the right side hangs down, in radians. */
    get side() {
      return side;
    },
    frame({ at: feet, heading, velocity, motion, grounded, calm }: Moved, seconds: number) {
      power = calm ? 1 : Math.min(1, power + seconds / STARTS);
      if (!calm) bobs += seconds;
      const bob = calm ? 0 : Math.sin(bobs * 1.9) * 0.028 + Math.sin(bobs * 3.1) * 0.01;
      const goal = feet.y + HIGH.stands + (HIGH.flies - HIGH.stands + bob) * smooth(power);
      const isNew = !(Math.hypot(feet.x - at.x, goal - at.y, feet.z - at.z) < JUMP);
      // Steps in the street do not shake it. In a jump it follows at once.
      at.y = isNew || power < 1 ? goal : at.y + (goal - at.y) * ease(grounded ? 9 : 22, seconds);
      [at.x, at.z] = [feet.x, feet.z];

      // What it gains and loses is seen as the distance to a speed that follows slowly.
      if (isNew) [slowX, slowZ] = [velocity.x, velocity.z];
      const [gainsX, gainsZ] = [(velocity.x - slowX) * 5, (velocity.z - slowZ) * 5];
      slowX += (velocity.x - slowX) * ease(5, seconds);
      slowZ += (velocity.z - slowZ) * ease(5, seconds);
      const lean = (turn: number) => {
        const to = direction(turn);
        const speed = velocity.x * to.x + velocity.z * to.z;
        const gains = gainsX * to.x + gainsZ * to.z;
        const wanted = speed * LEANS.speed + gains * LEANS.gains;
        return calm ? 0 : clamp(wanted, -LEANS.most, LEANS.most);
      };
      nose += (lean(heading) - nose) * ease(9, seconds);
      side += (lean(heading - Math.PI / 2) - side) * ease(9, seconds);

      const isFlip = motion === "flip";
      if (isFlip && !wasFlip && !calm) turned = 0;
      wasFlip = isFlip;
      turned = Math.min(1, turned + seconds / TURNS);
    },
  };
}
