// Boards with writing on them. This file knows nothing of Three.js, so it also works in the background and in tests.

import type { Point } from "../../core/shapes.ts";
import type { Landmark } from "../../data/schemas.ts";
import type { Place } from "../shapes/builder.ts";

type Three = Landmark["name"];

/** What is written on a board. */
export type Page =
  /** The way to another town, with its distance. */
  | { kind: "way"; to: "left" | "right"; arabic: string; latin: string; km: number }
  | { kind: "road"; text: string }
  /** The name on a building. */
  | { kind: "name"; text: string }
  /** A board of this project, for something that is lost or not certain. It stands in no real street. */
  | { kind: "own"; name: Three; says: Three };

export interface Board {
  page: Page;
  /** Lower left, lower right and upper left corner, for somebody who reads it. */
  corners: [Place, Place, Place];
  /** Its outline, against the clock, as shares of its width and height. Without it the board has four corners. */
  outline?: Point[] | undefined;
}

export const WHOLE: Point[] = [
  [0, 0],
  [1, 0],
  [1, 1],
  [0, 1],
];

const between = (a: Place, b: Place) => Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);

/** Its width and height in metres. */
export const sizeOf = ({ corners: [a, b, c] }: Board) => [between(a, b), between(a, c)] as const;

/** A point of the board. `x` runs to the right and `y` up, both from 0 to 1. */
export const pointOn = ({ corners: [a, b, c] }: Board, x: number, y: number) =>
  a.map((v, i) => v + (b[i]! - v) * x + (c[i]! - v) * y) as Place;
