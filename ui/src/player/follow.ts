// The camera that goes with the visitor: behind them on a boom, or in their own eyes. Taken over from Pr's Land. It runs once for
// each picture, not once for each step.

import { clamp, direction, ease, turnBetween, type Vec3 } from "../core/space.ts";
import { EYE, type Paths } from "../core/walk.ts";

/** How the visitor looks around: radians to the left and down, and steps of the wheel. `byHand` means that the mouse turns the
 * view all the time: then it never turns by itself while they walk. */
export interface Look {
  turn: number;
  tilt: number;
  zoom: number;
  byHand: boolean;
}
export const NO_LOOK: Look = { turn: 0, tilt: 0, zoom: 0, byHand: false };

/** Metres behind the visitor and over their feet. In a narrow alley the camera comes nearer, so it does not stick to the walls. */
const PLACES = {
  open: { distance: 4.4, height: 1.62 },
  alley: { distance: 2.9, height: 1.68 },
};
/** Metres to the next wall in the open, and in an alley. */
const ROOM = { open: 2.6, alley: 1.1 };
/** How much nearer and further the wheel brings it. */
const ZOOM = { nearest: 0.45, furthest: 2.4 };

const TILT = { lowest: -0.45, highest: 1.25 };
const EYE_TILT = { lowest: -1.3, highest: 1.3 };
/** How much the view looks down at first: from behind, and through the own eyes. */
const DOWN = { behind: 0.2, eyes: 0.02 };
/** The camera keeps this distance to walls, so it never looks inside one. */
const SKIN = 0.2;
/** After looking around by hand, the camera waits this long before it follows again. */
const PATIENCE = 1.6;
/** Degrees from the top to the bottom of the picture. */
const WIDE = { behind: 55, eyes: 62 };
/** At the third speed the view gets wider by so many degrees, and they run a little away from it, in metres. */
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
  let height = EYE;
  let feet = NaN;
  let rushes = 0;
  let sinceLook = PATIENCE;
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
      visitor: { at: Vec3; heading: number; speed: number; rush: number },
      look: Look,
      calm: boolean,
    ) {
      const isFirst = Number.isNaN(feet);
      const toward = (perSecond: number) => (isFirst ? 1 : ease(perSecond, seconds));
      const looked = look.turn !== 0 || look.tilt !== 0;
      sinceLook = looked ? 0 : sinceLook + seconds;
      heading += look.turn;
      const tilts = first ? EYE_TILT : TILT;
      tilt = clamp(tilt + look.tilt, tilts.lowest, tilts.highest);
      if (!first) zoom = clamp(zoom * (1 + look.zoom * 0.12), ZOOM.nearest, ZOOM.furthest);

      // Walking to the side slowly turns the view, so the keyboard alone is enough. Walking toward the
      // camera does not: it would spin around.
      const turn = turnBetween(heading, visitor.heading);
      const follows = !calm && !first && !look.byHand && sinceLook > PATIENCE;
      if (follows && visitor.speed > 0.5 && Math.abs(turn) < 2.4) {
        const strength =
          Math.min(1, visitor.speed / 4) * Math.sin(Math.min(Math.abs(turn), Math.PI / 2));
        heading += Math.sign(turn) * Math.min(Math.abs(turn), strength * 1.3 * seconds);
      }

      // Steps and landings would shake the picture, so the height follows with a small delay.
      const jump = visitor.at.y - feet;
      feet = isFirst || Math.abs(jump) > 3 ? visitor.at.y : feet + jump * ease(14, seconds);
      const { x, z } = visitor.at;
      const body = { low: feet + 0.4, high: feet + 1.8, seesPast: true };
      const room = paths.walls.clear([x, z], body, ROOM.open);
      const tight = clamp((ROOM.open - room) / (ROOM.open - ROOM.alley), 0, 1);
      narrow = isFirst ? tight : narrow + (tight - narrow) * ease(2.5, seconds);
      const { open, alley } = PLACES;
      const behind = open.height + (alley.height - open.height) * narrow;
      height += ((first ? EYE : behind) - height) * toward(10);
      opens += (Number(first) - opens) * toward(8);
      if (Math.abs(Number(first) - opens) < 0.005) opens = Number(first);

      const rush = calm || first ? 0 : visitor.rush;
      rushes += (rush - rushes) * ease(rush > rushes ? 3.5 : 1.8, seconds);
      if (Math.abs(rush - rushes) < 0.002) rushes = rush;
      const far = (open.distance + (alley.distance - open.distance) * narrow) * zoom;
      length += ((first ? 0 : far + rushes * RUSH.away) - length) * toward(first ? 12 : 6);
      if (first && length < 0.02) length = 0;

      const forward = direction(heading);
      const back = {
        x: -forward.x * Math.cos(tilt),
        y: Math.sin(tilt),
        z: -forward.z * Math.cos(tilt),
      };
      const target = { x, y: feet + height, z };
      const free = length > 0 ? paths.sight(target, back, length, SKIN) : 0;
      // In front of a wall at once, away from it slowly.
      reach = free < reach ? free : reach + (free - reach) * toward(5);
      at = {
        x: target.x + back.x * reach,
        y: target.y + back.y * reach,
        z: target.z + back.z * reach,
      };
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
      return tilt;
    },
    /** Metres between the camera and the head of the visitor. */
    get reach() {
      return reach;
    },
  };
}
