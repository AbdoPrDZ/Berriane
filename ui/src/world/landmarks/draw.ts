// Turns the landmark modules into shapes for the graphics card.

import { Builder, type Place, type Solid } from "../shapes/builder.ts";
import type { Detail } from "../shapes/masonry.ts";
import { proofOfLook } from "../../core/proof.ts";
import type { Landmark } from "../../data/schemas.ts";
import type { Model } from "./landmark.ts";
import type { Town } from "../town.ts";

export interface Drawn extends Pick<Model, "marks" | "views" | "boards"> {
  id: string;
  /** From the finest to the coarsest. */
  shapes: Solid[];
  /** The middle of it, and how far it reaches from there. */
  middle: Place;
  reach: number;
}

/** `looks` says how well the outside of each one is known. */
export function drawLandmarks(
  { models }: Pick<Town, "models">,
  { only, looks }: { only?: string | undefined; looks?: Map<string, Landmark["look"]> } = {},
): Drawn[] {
  return Object.entries(models)
    .filter(([id]) => (only ? id === only : true))
    .map(([id, { draw, marks, views, boards = [] }]) => {
      const shapes = ([0, 1, 2] as Detail[]).map((detail) => {
        const to = new Builder();
        const look = looks?.get(id);
        if (look) to.proof = proofOfLook(look);
        draw(to, detail);
        return to.finish();
      });
      return { id, shapes, marks, views, boards, ...extent(shapes[0]!) };
    });
}

function extent({ position }: Solid): { middle: Place; reach: number } {
  const low = [Infinity, Infinity, Infinity];
  const high = [-Infinity, -Infinity, -Infinity];
  position.forEach((value, i) => {
    low[i % 3] = Math.min(low[i % 3]!, value);
    high[i % 3] = Math.max(high[i % 3]!, value);
  });
  const middle = low.map((value, i) => (value + high[i]!) / 2) as Place;
  return { middle, reach: Math.hypot(...low.map((value, i) => (high[i]! - value) / 2)) };
}
