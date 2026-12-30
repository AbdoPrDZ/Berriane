// Somebody who goes through the town with the drone, and the camera that goes with it.

import type { Point } from "../core/shapes.ts";
import { turnOf } from "../core/space.ts";
import type { Paths } from "../core/walk.ts";
import { createFollow, NO_LOOK, type Follow, type Look } from "./follow.ts";
import { STEP } from "./gear.ts";
import { createPlayer, type Intent, type Player } from "./player.ts";

/** Longer pauses are not caught up, in seconds. */
const LONGEST = 0.1;
/** The camera moves less than this in a picture when it rests, in metres and radians. */
const RESTS = 1e-4;

export interface Start {
  at: Point;
  /** The direction of view, from north towards east, and how far down it looks. */
  turn: number;
  tilt?: number;
  /** Through the own eyes. */
  eyes: boolean;
}

export class Visit {
  readonly player: Player;
  readonly follow: Follow;
  /** How far the picture is between the last two steps, from 0 to 1. */
  between = 1;
  private waiting = 0;
  private faster = false;

  constructor(paths: Paths, { at, turn, tilt, eyes }: Start) {
    const heading = turnOf(turn);
    this.player = createPlayer(paths, at, heading);
    this.follow = createFollow(paths, { heading, eyes, ...(tilt !== undefined && { tilt }) });
    this.see(0, NO_LOOK, false);
  }

  /** Goes on for so many seconds. Says whether another picture is needed. */
  step(seconds: number, intent: Intent, look: Look, calm: boolean): boolean {
    const { player, follow } = this;
    const { at, heading, tilt, wide } = follow;
    // One press is one speed more, also when a slow picture holds several steps, and when a fast one holds none.
    this.faster ||= intent.faster;
    this.waiting += Math.min(Math.max(seconds, 0), LONGEST);
    // A little less than a step counts as one: 1/120 twice must not leave a rounding error behind.
    while (this.waiting >= STEP - 1e-9) {
      player.step({ ...intent, faster: this.faster }, follow.heading);
      this.faster = false;
      this.waiting = Math.max(0, this.waiting - STEP);
    }
    this.between = this.waiting / STEP;
    this.see(seconds, look, calm, intent.move.x);
    const moved = Math.hypot(follow.at.x - at.x, follow.at.y - at.y, follow.at.z - at.z);
    const turned = Math.abs(follow.heading - heading) + Math.abs(follow.tilt - tilt);
    return moved > RESTS || turned > RESTS || Math.abs(follow.wide - wide) > 0.001 || !player.rests;
  }

  private see(seconds: number, look: Look, calm: boolean, aside = 0) {
    const { player } = this;
    const visitor = { ...player.view(this.between), foot: player.foot, rush: player.rush, aside };
    this.follow.frame(seconds, visitor, look, calm);
  }
}

/** The one who walks now. The camera puts them here, and what draws them asks for them. */
export const walker: { now: Visit | undefined } = { now: undefined };
