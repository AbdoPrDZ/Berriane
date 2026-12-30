// Models of ordinary buildings that stand in the town without a developer: what the server and the town say to each other about them.

import type { Point } from "../core/shapes.ts";

/** From near, from the middle distance, and from far away. */
export const FORMS = ["fine", "middle", "far"] as const;
export type FormOf = (typeof FORMS)[number];

/** Triangles of the three forms. The first one is the limit for publishing at all. */
export const MOST_TRIANGLES: Record<FormOf, number> = { fine: 10_000, middle: 2_000, far: 400 };

export interface PublishedModel {
  id: string;
  /** The origin of the model. */
  at: Point;
  /** The middle of every building it takes the place of. */
  buildings: Point[];
  /** The name to thank, or nothing. */
  credit: string;
  triangles: Record<FormOf, number>;
  /** Metres from the ground at its origin. */
  high: number;
}
/** The same for the town: with the address of its forms, whether it is public or only looked at. */
export interface Model extends PublishedModel {
  /** Behind it comes the name of a form. */
  from: string;
}
/** The oldest comes first. Where two meet, it stays. */
export interface PublishedList {
  models: PublishedModel[];
}
