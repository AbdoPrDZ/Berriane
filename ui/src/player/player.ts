// How the drone of the visitor flies: it hangs in the air, leans into its way, glides on when nobody pushes any more, and comes back a
// little from a wall. Taken over from the drones of Pr's Land, with the same speeds. Where it can go is asked from the walls and the
// ground of the town. Berriane stands on a hill, so near the ground it keeps its height over the street by itself.

import type { Point } from "../core/shapes.ts";
import {
  clamp,
  direction,
  ease,
  mix,
  mixAngle,
  mixVec,
  turnBetween,
  type Vec3,
} from "../core/space.ts";
import { EYE, RADIUS, type Paths } from "../core/walk.ts";
import { createGear, STEP } from "./gear.ts";

/** Metres per second: usually, fast, and with the turbo. In the same order how much quicker it goes up and down. */
export const FLIES = { ahead: [9, 19, 34], up: 5.5, down: 4.5, quicker: [1, 1.6, 2.2] } as const;
/** Metres over the street at which it begins, and how much higher its camera looks: together as high as the eyes of a person. */
export const HOVER = 1.5;
export const LENS = EYE - HOVER;
/** It never comes nearer to the ground, and never goes higher over it, in metres. */
export const BOUNDS = { low: 0.55, high: 62, reach: 3800 };
/** What has to be free below and above its middle, in metres. Its guards are wider than `RADIUS`, but the alleys are narrow. */
const BODY = { below: 0.3, above: 0.25 };
/** Ground that is built, such as a terrace, is a wall when it is so much higher than the drone can go, in metres. */
const LEDGE = 0.6;
/** In one go it moves by no more than this, in metres. */
const PIECE = 0.3;
/** How quickly the speed follows the wish, per second. It glides on for a moment, as a drone does. */
const GRIP = { goes: 2.3, stops: 1.9, rises: 4 };
/** Up to this height it follows the ground. `pulls` is how quickly it comes back to its height over it, per second. */
const FOLLOWS = { up: 9, pulls: 5, grip: 9 };
/** Radians for each metre per second of its speed, and for each one of what is still missing. */
const LEANS = { speed: 0.019, push: 0.028, most: 0.6 };
/** This much of its speed comes back from a wall. */
const BOUNCE = 0.28;

/** What the visitor wants to do, whatever device they use. */
export interface Intent {
  /** From -1 to 1, seen by the camera: x to the right, y forward. */
  move: { x: number; y: number };
  /** From -1, down, to 1. */
  rise: number;
  run: boolean;
  /** Shift was pressed just now. Each press makes it faster still. */
  faster: boolean;
}

export type Motion = "hover" | "fly" | "fast" | "turbo";
/** Its middle, the direction of its nose, and how far that nose and its left side look up, in radians. */
export interface Standing {
  at: Vec3;
  heading: number;
  pitch: number;
  roll: number;
}

export type Player = ReturnType<typeof createPlayer>;
export function createPlayer(paths: Paths, [x, z]: readonly [number, number], heading: number) {
  const floorAt = (p: Point) => paths.heightAt(p);
  const bodyAt = (y: number) => ({
    radius: RADIUS,
    low: y - BODY.below,
    high: y + BODY.above,
  });
  const street = floorAt([x, z]);
  // In a low passage it begins lower.
  const room = paths.walls.under([x, z], street + BOUNDS.low) - BODY.above - 0.05;
  const begins = Math.max(street + BOUNDS.low, Math.min(street + HOVER, room));
  let now: Standing = { at: { x, y: begins, z }, heading, pitch: 0, roll: 0 };
  let before = now;
  const velocity: Vec3 = { x: 0, y: 0, z: 0 };
  let foot = street;
  /** The height over the ground that it keeps by itself, or nothing while somebody lifts it, or high up. */
  let keeps: number | undefined = begins - street;
  const gear = createGear();
  let rests = true;

  /** One piece of its way. */
  function goes(seconds: number) {
    const { at } = now;
    const from: Point = [at.x, at.z];
    const wanted: Point = [at.x + velocity.x * seconds, at.z + velocity.z * seconds];
    let to = from;
    if (wanted[0] !== from[0] || wanted[1] !== from[1]) {
      to = paths.walls.slide(
        from,
        wanted,
        bodyAt(at.y),
        (_, next) => floorAt(next) + BOUNDS.low < at.y + LEDGE,
      );
      const [ox, oz] = [to[0] - wanted[0], to[1] - wanted[1]];
      const out = Math.hypot(ox, oz);
      if (out > 1e-4) {
        // What it meets turns that part of its speed away.
        const into = -(velocity.x * ox + velocity.z * oz) / out;
        if (into > 0) {
          velocity.x += (ox / out) * into * (1 + BOUNCE);
          velocity.z += (oz / out) * into * (1 + BOUNCE);
        }
      }
      const edge = Math.hypot(...to) / BOUNDS.reach;
      if (edge > 1) to = from;
    }
    foot = floorAt(to);
    const [low, high] = [foot + BOUNDS.low, foot + BOUNDS.high];
    const wish = at.y + velocity.y * seconds;
    let y = clamp(wish, low, high);
    if (y !== wish) velocity.y = 0;
    // A roof below, or the room over a passage.
    if (y !== at.y && y !== low && !paths.walls.isFree(to, bodyAt(y))) {
      y = Math.max(at.y, low);
      velocity.y = 0;
      if (keeps !== undefined) keeps = y - foot;
    }
    now = { ...now, at: { x: to[0], y, z: to[1] } };
  }

  return {
    /** One step. `view` is where the camera looks. The nose follows it. */
    step({ move, rise, run, faster }: Intent, view: number) {
      before = now;
      const size = Math.min(1, Math.hypot(move.x, move.y));
      const moves = size >= 0.05;
      const stage = gear.step({ pressed: faster, runs: run, moves: moves || rise !== 0 });
      const pace = moves ? size * FLIES.ahead[stage] : 0;
      const goal = direction(view + Math.atan2(-move.x, move.y));
      const push = { x: goal.x * pace - velocity.x, z: goal.z * pace - velocity.z };
      const grip = ease(moves ? GRIP.goes : GRIP.stops, STEP);
      velocity.x += push.x * grip;
      velocity.z += push.z * grip;
      if (!moves && Math.hypot(velocity.x, velocity.z) < 0.04) velocity.x = velocity.z = 0;

      const { y } = now.at;
      if (rise !== 0) keeps = undefined;
      else if (keeps === undefined && Math.abs(velocity.y) < 0.4 && y - foot < FOLLOWS.up)
        keeps = y - foot;
      const missing = keeps === undefined ? 0 : foot + keeps - y;
      const [up, down] = [FLIES.up, FLIES.down].map((one) => one * FLIES.quicker[stage]) as [
        number,
        number,
      ];
      const climbs =
        rise !== 0
          ? rise * (rise > 0 ? up : down)
          : clamp(missing * FOLLOWS.pulls, -FLIES.down * 2.2, FLIES.up * 2.2);
      velocity.y += (climbs - velocity.y) * ease(keeps ? FOLLOWS.grip : GRIP.rises, STEP);
      if (rise === 0 && Math.abs(velocity.y) < 0.01 && Math.abs(missing) < 0.004) velocity.y = 0;

      const long = Math.hypot(velocity.x, velocity.y, velocity.z) * STEP;
      if (long > 0) {
        const pieces = Math.max(1, Math.ceil(long / PIECE));
        for (let i = 0; i < pieces; i++) goes(STEP / pieces);
      }

      const turn = turnBetween(now.heading, view);
      const nose = Math.abs(turn) < 1e-4 ? now.heading : now.heading + turn * ease(9, STEP);
      const [ahead, side] = [direction(nose), direction(nose - Math.PI / 2)];
      const along = (v: { x: number; z: number }, to: Vec3) => v.x * to.x + v.z * to.z;
      const leans = (to: Vec3) =>
        -(along(velocity, to) * LEANS.speed + along(push, to) * LEANS.push);
      const lean = (old: number, wanted: number) => {
        const next = mix(old, clamp(wanted, -LEANS.most, LEANS.most), ease(6, STEP));
        return Math.abs(next) < 1e-4 ? 0 : next;
      };
      now = {
        at: now.at,
        heading: nose,
        pitch: lean(now.pitch, leans(ahead)),
        roll: lean(now.roll, leans(side) + clamp(turn, -0.6, 0.6) * 0.35),
      };
      rests =
        velocity.x === 0 &&
        velocity.y === 0 &&
        velocity.z === 0 &&
        Math.abs(turn) < 1e-3 &&
        now.pitch === 0 &&
        now.roll === 0;
    },

    /** Its place and how it leans, at a moment between the last two steps. */
    view: (at = 1): Standing => ({
      at: mixVec(before.at, now.at, at),
      heading: mixAngle(before.heading, now.heading, at),
      pitch: mix(before.pitch, now.pitch, at),
      roll: mix(before.roll, now.roll, at),
    }),
    /** The height of the ground below it. */
    get foot() {
      return foot;
    },
    /** Metres per second over the ground. */
    get speed() {
      return Math.hypot(velocity.x, velocity.z);
    },
    /** How much of the turbo it has, from 0 at its fast speed to 1. */
    get rush() {
      const [, fast, turbo] = FLIES.ahead;
      return clamp((Math.hypot(velocity.x, velocity.z) - fast) / (turbo - fast), 0, 1);
    },
    /** It hangs still, so the picture can rest. */
    get rests() {
      return rests;
    },
    get motion(): Motion {
      const speed = Math.hypot(velocity.x, velocity.z);
      const [usual, fast, turbo] = FLIES.ahead;
      if (speed > (fast + turbo) / 2) return "turbo";
      if (speed > (usual + fast) / 2) return "fast";
      return speed > 0.3 || Math.abs(velocity.y) > 0.3 ? "fly" : "hover";
    },
  };
}
