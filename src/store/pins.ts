// Small things of the page that hang over places of the town: names and marks. The picture moves them, not React.

import type { Vec3 } from "../core/pick.ts";

export interface Pin {
  element: HTMLElement;
  at: Vec3;
  /** Where two would cover each other, the one with the smaller number stays. Below 0 it always stays: a mark (-2), and the chosen name (-1), which moves up. */
  rank: number;
}

export const pins = new Set<Pin>();
/** Counts the changes, and asks for a new picture. */
export const hanging: { turn: number; redraw: () => void; picture: HTMLElement | undefined } = {
  turn: 0,
  redraw: () => {},
  picture: undefined,
};

/** Hangs something up, until the answer is called. */
export function hang(pin: Pin) {
  const changed = () => {
    hanging.turn++;
    hanging.redraw();
  };
  pins.add(pin);
  changed();
  return () => {
    pins.delete(pin);
    changed();
  };
}
