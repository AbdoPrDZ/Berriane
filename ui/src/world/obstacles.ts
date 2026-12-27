// What a visitor cannot walk through, and what they can walk on beside the ground, for the whole town.

import { flightsOf, floorsOfFlights } from "../core/stairs.ts";
import type { Floor } from "../core/walk.ts";
import type { Quarter } from "../core/houses.ts";
import { barriersOf, type Barrier } from "../core/walls.ts";
import type { StreetFile } from "../data/schemas.ts";
import type { Landmark } from "../data/schemas.ts";
import { standBarriers, standsOf } from "./signs/stands.ts";
import { lampBarriers, lampsOf } from "./streets/road.ts";
import type { Town } from "./town.ts";
import { gardenBarriers } from "./vegetation/gardens.ts";

export interface Obstacles {
  barriers: Barrier[];
  floors: Floor[];
}

export function obstaclesOf(
  { ground, houses, designs, models, grove }: Town,
  outside: readonly Quarter[],
  { streets, ring, islands }: Pick<StreetFile, "streets" | "ring" | "islands">,
  known: readonly Landmark[] = [],
): Obstacles {
  const landmarks = Object.values(models);
  const rings = [...houses, ...outside].map((house) => house.ring);
  return {
    barriers: [
      ...barriersOf(houses),
      ...barriersOf(outside),
      ...landmarks.flatMap(({ barriers }) => barriers),
      ...gardenBarriers(grove, (x, z) => ground.at(x, z)),
      ...lampBarriers(lampsOf({ streets, islands, houses: rings }), ground),
      ...standBarriers(standsOf(known), ground),
      // For somebody who flies.
      ...designs.flatMap(({ stair }, i) =>
        stair ? [{ ring: stair.ring, low: houses[i]!.roof, high: stair.top }] : [],
      ),
    ],
    floors: [
      ...landmarks.flatMap(({ floors }) => floors ?? []),
      ...floorsOfFlights(flightsOf(streets, ground, ring)),
    ],
  };
}
