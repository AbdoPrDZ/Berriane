import { create } from "zustand";
import type { Mode } from "../camera/move.ts";
import type { Opening } from "../camera/opening.ts";
import type { Orbit } from "../camera/orbit.ts";

interface View {
  mode: Mode;
  /** Whether it is known by now what stands in the way of somebody who walks or flies. */
  canWalk: boolean;
  /** That could not be found out. `again` tries once more. */
  noWalls: boolean;
  /** The mouse belongs to the view: it turns without a button. */
  looks: boolean;
  /** Somebody who walks sees through their own eyes. */
  ownEyes: boolean;
  /** The opening flight is on. */
  opening: boolean;
  /** The landmark that it shows now. */
  passing: string | undefined;
  /** The last thing that touched the picture was a finger, or there is nothing else. */
  touch: boolean;
  /** Where a thumb began to push, and how far it is from there now, in pixels. */
  stick: { x: number; y: number; dx: number; dy: number } | undefined;
  // The camera puts its own functions here.
  /** Changes the way of moving. */
  enter: (mode: Mode) => void;
  see: (ownEyes: boolean) => void;
  /** Flies to a view from above, or is there at once. */
  show: (orbit: Orbit, atOnce?: boolean) => void;
  /** Begins the opening flight, and leaves out the rest of it. */
  play: (opening: Opening) => void;
  skip: () => void;
  /** Goes to a place: x, z, direction of view and how far down it looks. */
  stand: (at: [x: number, z: number, turn: number, tilt: number]) => void;
  /** Presses a key for the buttons on a touch screen. */
  press: (key: "ShiftLeft") => void;
  /** Holds one, or lets it go. */
  hold: (key: "Space" | "KeyC", yes: boolean) => void;
  again: () => void;
}

export const useView = create<View>(() => ({
  mode: "overview",
  canWalk: false,
  noWalls: false,
  looks: false,
  ownEyes: false,
  opening: false,
  passing: undefined,
  touch: matchMedia("(pointer: coarse)").matches,
  stick: undefined,
  enter: () => {},
  see: () => {},
  show: () => {},
  play: () => {},
  skip: () => {},
  stand: () => {},
  press: () => {},
  hold: () => {},
  again: () => {},
}));
