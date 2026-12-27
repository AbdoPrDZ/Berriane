// The ground of the landmarks, from the database.

import type { LandmarkDatabase } from "../../ui/src/data/schemas.ts";
import type { Point } from "../../ui/src/core/shapes.ts";
import type { Street } from "../../ui/src/core/streets.ts";
import { isIn, rectangle, streetGround, type Shape } from "./blocks.ts";

export interface Site {
  id: string;
  /** On an `open` part people walk. */
  parts: { what: string; shape: Shape; open?: boolean }[];
}

/** `ring` gives an outline of the map. */
export function readSites(
  { landmarks }: LandmarkDatabase,
  blocks: Shape[],
  ring: (id: number) => Point[],
  streets: Street[],
): Site[] {
  return landmarks.flatMap(({ id, position: { site } }) => {
    if (!site) return [];
    const parts = site.parts.map((part) => {
      if ("osm" in part) return { what: part.what, shape: [ring(part.osm)] };
      if ("street" in part) {
        const street = streets.find(({ id }) => id === part.street);
        if (!street) throw new Error(`${id}: ${part.street} is not a street`);
        return { what: part.what, shape: streetGround([street])[0]!, open: true };
      }
      if ("ring" in part) return { what: part.what, shape: [part.ring] };
      if ("at" in part)
        return { what: part.what, shape: [rectangle(part.at, part.size, part.turn)] };
      const block = blocks.find((shape) => isIn(part.block, shape));
      if (!block) throw new Error(`${id}: its block is a street`);
      return { what: part.what, shape: block };
    });
    return [{ id, parts }];
  });
}
