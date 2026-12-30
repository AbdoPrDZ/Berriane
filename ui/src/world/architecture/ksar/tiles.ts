// The houses of the ksar in tiles, for the graphics card.

import { distance, type Point } from "../../../core/shapes.ts";
import type { Town } from "../../town.ts";
import type { Place, Solid } from "../../shapes/builder.ts";
import type { Detail } from "../../shapes/masonry.ts";
import { drawHouses, tilesOf } from "./draw.ts";

/** Metres from the edge of a tile: where its finest form is made, where it is thrown away, and where the coarsest begins. */
export const FINE = 35;
export const GONE = 50;
export const FAR = 330;

export interface Tile {
  key: string;
  /** The form for the streets around, and the one for far away. The finest is drawn when somebody comes near. */
  middle: Solid;
  far: Solid;
  /** The place in the middle of it, and how far it reaches from there. */
  at: Place;
  reach: number;
}

export const drawTile = (
  { houses, designs, ground, given }: Town,
  key: string,
  detail: Detail,
): Solid =>
  drawHouses(
    tilesOf(houses).get(key) ?? [],
    houses,
    designs,
    (x, z) => ground.at(x, z),
    detail,
    given,
  );

export const drawKsar = (town: Town): Tile[] =>
  [...tilesOf(town.houses)].map(([key, which]) => {
    const own = which.map((i) => town.houses[i]!);
    const all = own.flatMap(({ ring }) => ring);
    const mean = (k: 0 | 1) => all.reduce((sum, p) => sum + p[k], 0) / all.length;
    const at: Point = [mean(0), mean(1)];
    const height = own.reduce((sum, { roof }) => sum + roof, 0) / own.length;
    return {
      key,
      middle: drawTile(town, key, 1),
      far: drawTile(town, key, 2),
      at: [at[0], height, at[1]],
      reach: Math.max(...all.map((p) => distance(p, at))),
    };
  });
