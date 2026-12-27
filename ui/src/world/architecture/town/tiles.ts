// The houses outside the ksar in tiles, for the graphics card.

import type { Quarter } from "../../../core/houses.ts";
import type { Extent } from "../../../core/horizon.ts";
import { boxOf, centreOf } from "../../../core/shapes.ts";
import type { Solid } from "../../shapes/builder.ts";
import { drawSimple } from "./simple.ts";

/** Metres along the side of a tile. */
const TILE = 110;
/** Metres from the edge of a tile where its fine form is made, and where it is thrown away. */
export const FINE = 60;
export const GONE = 80;

export interface TownTile {
  key: string;
  shape: Solid;
  extent: Extent;
  /** Whether it has a fine form, for a visitor who comes near. */
  fronts: boolean;
  /** Its lowest point. */
  low: number;
}

/**
 * The houses of each tile, by its name, in the order of the file: the nearest to the ksar first. Houses that are only ever drawn in
 * their simple form have tiles of their own.
 */
export function tilesOf(houses: readonly Quarter[]): Map<string, number[]> {
  const tiles = new Map<string, number[]>();
  houses.forEach(({ ring, zone }, i) => {
    const [x, z] = centreOf(ring);
    const key = `${Math.floor(x / TILE)},${Math.floor(z / TILE)}${zone === "simple" ? " simple" : ""}`;
    const list = tiles.get(key);
    if (list) list.push(i);
    else tiles.set(key, [i]);
  });
  return tiles;
}

/** One of `parts` parts of the town, in its simple form. */
export function drawPart(houses: readonly Quarter[], part: number, parts: number): TownTile[] {
  const tiles = [...tilesOf(houses)];
  // The first part is the smallest, so the houses next to the ksar are there soon.
  const from = Math.round(tiles.length * (part / parts) ** 1.3);
  const to = Math.round(tiles.length * ((part + 1) / parts) ** 1.3);
  return tiles.slice(from, to).map(([key, which]) => {
    const own = which.map((i) => houses[i]!);
    return {
      key,
      shape: drawSimple(which, houses),
      fronts: own[0]!.zone === "fronts",
      extent: {
        ...boxOf(own.flatMap(({ ring }) => ring)),
        top: Math.max(...own.map(({ top }) => top)),
      },
      low: Math.min(...own.map(({ foot }) => foot)),
    };
  });
}
