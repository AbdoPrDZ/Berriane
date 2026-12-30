// The camera that goes with the drone: behind it on a boom, or the camera that it carries itself. Taken over from Pr's Land. It runs once for
// each picture, not once for each step.

import { clamp, direction, ease, turnBetween, type Vec3 } from "../core/space.ts";
import type { Paths } from "../core/walk.ts";
import { LENS, type Standing } from "./player.ts";

/** How the visitor looks around: radians to the left and down, and steps of the wheel. `byHand` means that the mouse turns the
 * view all the time: then it never turns by itself while they fly. */
export interface Look {
  turn: number;
  tilt: number;
  zoom: number;
  byHand: boolean;
}
export const NO_LOOK: Look = { turn: 0, tilt: 0, zoom: 0, byHand: false };

/** Metres behind the drone and over it. In a narrow alley the camera comes nearer, so it does not stick to the walls. */
const PLACES = {
  open: { distance: 3.2, height: 0.5 },
  alley: { distance: 2.6, height: 0.45 },
};
/** Metres to the next wall in the open, and in an alley. */
const ROOM = { open: 2.6, alley: 1.1 };
/** How much nearer and further the wheel brings it. */
const ZOOM = { nearest: 0.5, furthest: 2.8 };

const TILT = { lowest: -0.45, highest: 1.25 };
const EYE_TILT = { lowest: -1.3, highest: 1.3 };
/** How much the view looks down at first: from behind, and through the own eyes. */
const DOWN = { behind: 0.2, eyes: 0.02 };
/** The camera keeps this distance to walls, so it never looks inside one. */
const SKIN = 0.2;
/** Radians for each second that the keys to the side turn the view, when no mouse does it: around a bend, and not only sideways. */
const CIRCLES = 0.95;
/** The camera of the drone stays nearly level: only this much of how it leans is felt. */
const FELT = { pitch: 0.3, roll: 0.55 };
/** Degrees from the top to the bottom of the picture. */
const WIDE = { behind: 55, eyes: 62 };
/** With the turbo the view gets wider by so many degrees, and the drone flies a little away from it, in metres. */
const RUSH = { wider: 9, away: 1.1 };

export type Follow = ReturnType<typeof createFollow>;

/** `eyes` is true for a view through the own eyes. Then it begins exactly there. */
export function createFollow(
  paths: Paths,
  start: { heading: number; tilt?: number; eyes: boolean },
) {
  let heading = start.heading;
  let first = start.eyes;
  let tilt = start.tilt ?? (first ? DOWN.eyes : DOWN.behind);
  /** How much the view belongs to the own eyes, from 0 to 1. */
  let opens = Number(first);
  let zoom = 1;
  /** How narrow the place is, from 0 to 1. */
  let narrow = NaN;
  let length = 0;
  let reach = 0;
  let height = LENS;
  let isFirst = true;
  let [nods, rolls] = [0, 0];
  let rushes = 0;
  let at: Vec3 = { x: 0, y: 0, z: 0 };

  return {
    /** Through the own eyes, or from behind. */
    get first() {
      return first;
    },
    see(yes: boolean) {
      if (first === yes) return;
      first = yes;
      tilt = yes ? DOWN.eyes : DOWN.behind;
    },

    /** `calm` is for visitors who get sick when the view moves by itself. */
    frame(
      seconds: number,
      /** `aside` is how much it goes to the side, from -1 to 1. */
      visitor: Standing & { foot: number; rush: number; aside: number },
      look: Look,
      calm: boolean,
    ) {
      const toward = (perSecond: number) => (isFirst ? 1 : ease(perSecond, seconds));
      heading += look.turn;
      const tilts = first ? EYE_TILT : TILT;
      tilt = clamp(tilt + look.tilt, tilts.lowest, tilts.highest);
      if (!first) zoom = clamp(zoom * (1 + look.zoom * 0.12), ZOOM.nearest, ZOOM.furthest);

      // Four keys or two thumbs are enough to fly: to the side means around a bend.
      if (!calm && !look.byHand) heading -= visitor.aside * CIRCLES * seconds;

      const { x, y, z } = visitor.at;
      const body = { low: y - 0.5, high: y + 0.6, seesPast: true };
      const room = paths.walls.clear([x, z], body, ROOM.open);
      const tight = clamp((ROOM.open - room) / (ROOM.open - ROOM.alley), 0, 1);
      narrow = isFirst ? tight : narrow + (tight - narrow) * ease(2.5, seconds);
      const { open, alley } = PLACES;
      const behind = open.height + (alley.height - open.height) * narrow;
      height += ((first ? LENS : behind) - height) * toward(10);
      opens += (Number(first) - opens) * toward(8);
      if (Math.abs(Number(first) - opens) < 0.005) opens = Number(first);

      const rush = calm || first ? 0 : visitor.rush;
      rushes += (rush - rushes) * ease(rush > rushes ? 3.5 : 1.8, seconds);
      if (Math.abs(rush - rushes) < 0.002) rushes = rush;
      const far = (open.distance + (alley.distance - open.distance) * narrow) * zoom;
      length += ((first ? 0 : far + rushes * RUSH.away) - length) * toward(first ? 12 : 6);
      if (first && length < 0.02) length = 0;

      const felt = calm ? 0 : opens;
      nods = visitor.pitch * Math.cos(turnBetween(heading, visitor.heading)) * FELT.pitch * felt;
      rolls = visitor.roll * FELT.roll * felt;

      const forward = direction(heading);
      const down = tilt - nods;
      const back = {
        x: -forward.x * Math.cos(down),
        y: Math.sin(down),
        z: -forward.z * Math.cos(down),
      };
      // In a low passage there is no room over it.
      const roof = paths.walls.under([x, z], y) - SKIN - 0.02;
      const target = { x, y: Math.max(y, Math.min(y + height, roof)), z };
      const free = length > 0 ? paths.sight(target, back, length, SKIN) : 0;
      // In front of a wall at once, away from it slowly.
      reach = free < reach ? free : reach + (free - reach) * toward(5);
      at = {
        x: target.x + back.x * reach,
        y: target.y + back.y * reach,
        z: target.z + back.z * reach,
      };
      isFirst = false;
    },

    get at() {
      return at;
    },
    /** How wide it sees, from the top to the bottom, in degrees. */
    get wide() {
      return WIDE.behind + (WIDE.eyes - WIDE.behind) * opens + rushes * RUSH.wider;
    },
    /** The direction of the view on the ground. */
    get heading() {
      return heading;
    },
    get tilt() {
      return tilt - nods;
    },
    /** How far its right side hangs down, in radians. */
    get lean() {
      return -rolls;
    },
    /** Metres between the camera and the drone. */
    get reach() {
      return reach;
    },
  };
}
