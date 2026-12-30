// Everything that is known about the town before anything is drawn: ground, houses with their designs, landmarks, walls.

import type { Ground } from "../core/ground.ts";
import type { Given } from "../core/given.ts";
import type { House } from "../core/houses.ts";
import type { Grove } from "../core/plants.ts";
import type { Sites } from "../core/sites.ts";
import { inside } from "../core/shapes.ts";
import { barriersOf, Walls } from "../core/walls.ts";
import { designsOf, type Design } from "./architecture/ksar/rules.ts";
import type { Model } from "./landmarks/landmark.ts";
import { shopsBeside } from "./landmarks/market-street.ts";
import { MODELS } from "./landmarks/registry.ts";

export interface Town {
  ground: Ground;
  sites: Sites;
  houses: House[];
  designs: Design[];
  /** Shapes that somebody gave, by the number of the house whose place they take. */
  given: Map<number, Given>;
  models: Record<string, Model>;
  /** Palms, garden walls and wells. */
  grove: Grove;
  /** Houses and landmarks. */
  walls: Walls;
}

export function townOf(
  ground: Ground,
  sites: Sites,
  houses: House[],
  grove: Grove,
  shapes: readonly Given[] = [],
): Town {
  const models = Object.fromEntries(
    Object.entries(MODELS).map(([id, make]) => [id, make(ground, sites, houses)]),
  );
  const walls = new Walls([
    ...barriersOf(houses),
    ...Object.values(models).flatMap(({ barriers }) => barriers),
  ]);
  const designs = designsOf(houses, {
    land: (x, z) => ground.at(x, z),
    walls,
    taken: shopsBeside(sites),
  });
  const given = new Map(
    shapes.map((shape) => {
      const house = houses.findIndex(({ ring }) => inside(shape.at, ring));
      if (house < 0) throw new Error(`No house stands where ${shape.id} was given`);
      return [house, shape];
    }),
  );
  return { ground, sites, houses, designs, given, models, grove, walls };
}
