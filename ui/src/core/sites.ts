import type { Point } from "./shapes.ts";

/** A piece of ground a landmark stands on. The first ring is its outline, more rings are holes. */
export interface SitePart {
  what: string;
  shape: Point[][];
}

/** The ground of all landmarks with a known place, by their names in the database. */
export type Sites = Record<string, SitePart[]>;
