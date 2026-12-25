// How the visitor moves: they walk, run, rush, jump, slide to a stop and drift around a bend. Taken over from Pr's Land, with the
// same speeds. Where they can go is asked from the walls and the ground of the town.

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
import type { Leaper, Paths } from "../core/walk.ts";
import { createGear, STEP } from "./gear.ts";

/** Metres a second. People are slower, but the town is large. The owner chose these for Pr's Land. */
export const SPEED = { walk: 6.2, run: 8.6, rush: 21, flash: 30 };
const SPEEDS = [SPEED.walk, SPEED.run, SPEED.rush, SPEED.flash] as const;

const GRAVITY = 20;
/** Gives a jump of about 1.1 m. */
const JUMP = 6.7;
/**
 * A second press in the air makes a long jump of it, and a third one a somersault that goes higher and further still: up
 * again, and ahead with `least` metres per second, or with `more` than they had. They fall softer in both. Each comes
 * once until they stand again.
 */
export const LEAPS = [
  { doing: "leap", up: 6.6, least: 13, more: 4, most: 33, falls: 0.72 },
  { doing: "flip", up: 8.4, least: 17, more: 4, most: 36, falls: 0.66 },
] as const;
/** How quickly the speed follows the wish of the visitor, per second. */
const GRIP = { ground: 16, air: 2.5, rush: 7 };
/** Over a run they get faster by this, in metres per second for each second. */
const GAINS = 17;
/**
 * Nobody stops at once from the second speed: they slide, turned to the side. `from` is the speed at which that begins,
 * `to` the one at which they stand, and `slows` how much of it goes in each second. Over the second speed they brake
 * harder, by `harder` for each metre per second.
 */
export const SLIDES = { from: 11.5, to: 1.4, slows: 24, harder: 1.8 };
/**
 * So fast nobody turns on the spot: they go around a bend, faster than `from`. `turns` is how fast they turn at the second
 * and at the third speed, in radians per second, and `follows` how much of what is missing they turn in each second. A
 * bend that pulls to the side by more than `begins`, in metres per second squared, is a drift until it pulls less than
 * `ends`. `costs` is the part of their speed that is gone in the hardest one.
 */
const DRIFTS = {
  from: 12,
  turns: { rush: 5.4, flash: 4 },
  follows: 9,
  begins: 34,
  hardest: 95,
  ends: 15,
  costs: 0.16,
};
/** Who asks for a way back slides too. -1 is straight back. */
const BACK = -0.35;
/** A jump still counts this long after the edge of a terrace, and this long before landing. */
const FORGIVING = 0.12;
const LANDING = 0.25;
/** Whoever loses more of their way than this part to a wall ends a long jump there. */
const BLOCKED = 0.3;

/** What the visitor wants to do, whatever device they use. */
export interface Intent {
  /** From -1 to 1, seen by the camera: x to the right, y forward. */
  move: { x: number; y: number };
  run: boolean;
  /** Shift was pressed just now. Each press makes them faster still. */
  faster: boolean;
  jump: boolean;
}

export type Motion =
  "idle" | "walk" | "run" | "slide" | "jump" | (typeof LEAPS)[number]["doing"] | "fall" | "land";
export interface Standing {
  at: Vec3;
  heading: number;
}

/** How much of the second speed that is, and of the third one: each from 0, at the speed before it, to 1. */
const rushOf = (speed: number) => clamp((speed - SPEED.run) / (SPEED.rush - SPEED.run), 0, 1);
const flashOf = (speed: number) => clamp((speed - SPEED.rush) / (SPEED.flash - SPEED.rush), 0, 1);

export type Player = ReturnType<typeof createPlayer>;
export function createPlayer(paths: Paths, [x, z]: readonly [number, number], heading: number) {
  const { foot } = paths.stand([x, z]);
  let place: Leaper = { x, z, foot, y: foot };
  let now: Standing = { at: { x, y: foot, z }, heading };
  let before = now;
  let velocity: Vec3 = { x: 0, y: 0, z: 0 };
  let grounded = true;
  let sinceGround = 0;
  let sinceWish = Infinity;
  let sinceLanding = Infinity;
  const gear = createGear();
  let slides = false;
  /** The speed of a jump out of the air, or 0, and how many of them there were since they stood. */
  let leaps = 0;
  let leapt = 0;
  /** They drift around a bend, and how hard: to the left more than 0. The last one changes softly. */
  let [isDrifting, drift] = [false, 0];

  /** Around a bend at speed: they turn only so fast, and what is missing of the bend is a drift. */
  function bends(goal: number, pace: number, grip: number) {
    const fast = Math.hypot(velocity.x, velocity.z);
    const goes = Math.atan2(velocity.x, velocity.z);
    const most = mix(DRIFTS.turns.rush, DRIFTS.turns.flash, flashOf(fast)) * STEP;
    const turn = clamp(turnBetween(goes, goal) * ease(DRIFTS.follows, STEP), -most, most);
    const pull = (Math.abs(turn) / STEP) * fast;
    isDrifting = pull > (isDrifting ? DRIFTS.ends : DRIFTS.begins);
    const hard = clamp((pull - DRIFTS.ends) / (DRIFTS.hardest - DRIFTS.ends), 0, 1);
    const next = fast + (pace * (1 - hard * DRIFTS.costs) - fast) * grip;
    const to = direction(goes + turn);
    velocity.x = to.x * next;
    velocity.z = to.z * next;
    return isDrifting ? Math.sign(turn) * mix(0.55, 1, hard) : 0;
  }

  return {
    step(intent: Intent, viewHeading: number) {
      before = now;
      // The wish, turned from the view of the camera into the world.
      const size = Math.min(1, Math.hypot(intent.move.x, intent.move.y));
      const moves = size >= 0.05;
      const wanted = viewHeading + Math.atan2(-intent.move.x, intent.move.y);
      const own = SPEEDS[gear.step({ pressed: intent.faster, runs: intent.run, moves })];
      const wants = moves ? size * own : 0;
      // In a long jump they go on by themselves, and only choose the direction.
      const speed = leaps > 0 ? leaps : wants;
      const goal = direction(leaps > 0 && wants === 0 ? now.heading : wanted);
      // The faster they are, the wider are their bends, and the longer is their way to a stop.
      const fast = Math.hypot(velocity.x, velocity.z);
      const over = rushOf(Math.max(speed, fast));
      const perSecond = grounded ? mix(GRIP.ground, GRIP.rush, over) : GRIP.air;
      const grip = ease(perSecond, STEP);
      const ahead = fast > 0.1 ? (goal.x * velocity.x + goal.z * velocity.z) / fast : 1;
      const stops = grounded && (speed === 0 || ahead < BACK);
      slides = stops && fast > (slides ? SLIDES.to : SLIDES.from);
      let leans = 0;
      if (slides) {
        const slows = SLIDES.slows + Math.max(0, fast - SPEED.rush) * SLIDES.harder;
        const left = Math.max(0, 1 - (slows * STEP) / fast);
        velocity.x *= left;
        velocity.z *= left;
      } else {
        const pace =
          leaps > 0 ? speed : Math.min(speed, Math.max(fast, SPEED.run) + GAINS / perSecond);
        if (grounded && speed > 0 && fast > DRIFTS.from) leans = bends(wanted, pace, grip);
        else {
          velocity.x += (goal.x * pace - velocity.x) * grip;
          velocity.z += (goal.z * pace - velocity.z) * grip;
        }
      }
      if (leans === 0) isDrifting = false;
      drift = mix(drift, leans, ease(leans === 0 ? 6 : 13, STEP));
      if (leans === 0 && Math.abs(drift) < 0.01) drift = 0;
      if (speed === 0 && grounded && Math.hypot(velocity.x, velocity.z) < 0.05)
        velocity.x = velocity.z = 0;
      const heading =
        wants > 0 && !slides ? mixAngle(now.heading, wanted, ease(14, STEP)) : now.heading;

      sinceWish = intent.jump ? 0 : sinceWish + STEP;
      sinceGround = grounded ? 0 : sinceGround + STEP;
      sinceLanding += STEP;
      if (sinceWish < FORGIVING && sinceGround < FORGIVING && velocity.y <= 0) {
        velocity.y = JUMP;
        grounded = false;
        sinceGround = sinceWish = Infinity;
      } else if (intent.jump && !grounded && leapt < LEAPS.length) {
        const { up, least, more, most } = LEAPS[leapt]!;
        leaps = clamp(Math.hypot(velocity.x, velocity.z) + more, least, most);
        leapt += 1;
        const to = direction(wants > 0 ? wanted : heading);
        velocity = { x: to.x * leaps, y: up, z: to.z * leaps };
        sinceWish = Infinity;
      } else {
        const falls = GRAVITY * (leaps > 0 ? LEAPS[leapt - 1]!.falls : 1);
        velocity.y = grounded ? 0 : Math.max(-30, velocity.y - falls * STEP);
      }

      const { y: falling } = velocity;
      const by = { x: velocity.x * STEP, y: velocity.y * STEP, z: velocity.z * STEP };
      const next = paths.step(place, by, grounded);
      if (next.grounded && !grounded && falling < -3) sinceLanding = 0;
      grounded = next.grounded;
      // Whoever meets a wall falls down at it.
      if (grounded || next.lost > BLOCKED) leaps = 0;
      if (grounded) leapt = 0;
      if (grounded || next.ceiling) velocity.y = 0;
      // A wall takes the speed that goes into it.
      if (next.lost > 0.001) {
        velocity.x = (next.x - place.x) / STEP;
        velocity.z = (next.z - place.z) / STEP;
      }
      place = next;
      now = { at: { x: next.x, y: next.y, z: next.z }, heading };
    },

    /** The place of the feet and the heading, at a moment between the last two steps. */
    view: (at = 1): Standing => ({
      at: mixVec(before.at, now.at, at),
      heading: mixAngle(before.heading, now.heading, at),
    }),
    /** The height of the ground below them. */
    get foot() {
      return place.foot;
    },
    get speed() {
      return Math.hypot(velocity.x, velocity.z);
    },
    /** In metres per second. */
    get velocity(): Readonly<Vec3> {
      return velocity;
    },
    /** How much of the second speed they have, from 0 at a run to 1. */
    get rush() {
      return rushOf(Math.hypot(velocity.x, velocity.z));
    },
    /** How much of the third speed they have, from 0 at the second one to 1. */
    get flash() {
      return flashOf(Math.hypot(velocity.x, velocity.z));
    },
    /** How hard they drift around a bend, from 0 to 1. To the right it is less than 0. */
    get drift() {
      return drift;
    },
    get grounded() {
      return grounded;
    },
    get motion(): Motion {
      const speed = Math.hypot(velocity.x, velocity.z);
      if (leaps > 0) return LEAPS[leapt - 1]!.doing;
      if (!grounded) return velocity.y > 1 ? "jump" : "fall";
      if (slides) return "slide";
      if (speed > (SPEED.walk + SPEED.run) / 2) return "run";
      if (speed > 0.3) return "walk";
      return sinceLanding < LANDING ? "land" : "idle";
    },
  };
}
