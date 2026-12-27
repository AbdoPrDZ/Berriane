// The flight that opens the page: a smooth way through a few places, each reached at its own time.

import type { Views } from "../data/schemas.ts";
import { clamp } from "../core/space.ts";
import { WIDE, type Orbit } from "./orbit.ts";
import { poseOf, type Pose } from "./pose.ts";

export type Opening = Views["opening"];
export type Best = Views["best"][number];

/** Seconds in which the flight slows down before the place where it waits for the light. */
const SLOWS = 4;

/**
 * Numbers that change smoothly from one place to the next. It begins and ends at rest, and neither the speed nor its change ever
 * jumps.
 */
function smooth(times: readonly number[], values: readonly number[]): (time: number) => number {
  const last = times.length - 1;
  // The speed at each place, from the condition that the change of the speed is the same on both of its sides.
  const speeds = new Array<number>(times.length).fill(0);
  const [over, right] = [[...speeds], [...speeds]];
  const slope = (i: number) => (values[i + 1]! - values[i]!) / (times[i + 1]! - times[i]!);
  for (let i = 1; i < last; i++) {
    const [a, b] = [1 / (times[i]! - times[i - 1]!), 1 / (times[i + 1]! - times[i]!)];
    const middle = 2 * (a + b) - a * over[i - 1]!;
    over[i] = b / middle;
    right[i] = (3 * (slope(i - 1) * a + slope(i) * b) - a * right[i - 1]!) / middle;
  }
  for (let i = last - 1; i > 0; i--) speeds[i] = right[i]! - over[i]! * speeds[i + 1]!;
  return (time) => {
    const t = clamp(time, times[0]!, times[last]!);
    let i = 0;
    while (i < last - 1 && t > times[i + 1]!) i++;
    const long = times[i + 1]! - times[i]!;
    const s = (t - times[i]!) / long;
    const [p, q] = [1 - s, s * s * (3 - 2 * s)];
    return (
      values[i]! * (1 - q) +
      values[i + 1]! * q +
      long * s * p * (speeds[i]! * p - speeds[i + 1]! * s)
    );
  };
}

/** The same flight with another view at its end. `land` is the height of the ground. */
export function endingIn(
  opening: Opening,
  end: Orbit,
  land: (x: number, z: number) => number,
): Opening {
  const { eye, turn, tilt } = poseOf(end, WIDE, land);
  const { time } = opening.stops.at(-1)!;
  return { ...opening, stops: [...opening.stops.slice(0, -1), { time, eye, turn, tilt }], end };
}

export class Flight {
  /** Seconds from the beginning to the end. */
  readonly long: number;
  /** The view from above in which it ends. The visitor goes on from there. */
  readonly end: Orbit;
  /** Seconds that have gone by. */
  gone = 0;
  private readonly wait: number;
  private readonly parts: ((time: number) => number)[];

  constructor({ stops, end, wait }: Opening) {
    const times = stops.map(({ time }) => time);
    this.long = times.at(-1)!;
    this.end = end;
    this.wait = wait;
    this.parts = [0, 1, 2, 3, 4].map((i) =>
      smooth(
        times,
        stops.map(({ eye, turn, tilt }) => [...eye, turn, tilt][i]!),
      ),
    );
  }

  at(time: number): Pose {
    const [x, y, z, turn, tilt] = this.parts.map((part) => part(time)) as [
      number,
      number,
      number,
      number,
      number,
    ];
    return { eye: [x, y, z], turn, tilt, lean: 0, wide: WIDE };
  }

  /** Goes on for so many seconds. Until the light of the town is worked out, it does not fly into the town. */
  step(seconds: number, isLit: boolean): Pose {
    const { gone, wait } = this;
    const slower = isLit || gone > wait ? 1 : clamp((wait - gone) / SLOWS, 0, 1);
    this.gone = Math.min(this.long, gone + seconds * slower);
    return this.at(this.gone);
  }

  get isOver() {
    return this.gone >= this.long;
  }
}
