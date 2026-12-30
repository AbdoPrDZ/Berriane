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
  /** How many of the barriers at the beginning are houses of the ksar. Those outside come right behind them. */
  ksar: number;
  /** Which barriers are the little houses over a stair, by the number of their house in the ksar. */
  stairs: Map<number, number>;
}

export function obstaclesOf(
  { ground, houses, designs, given, models, grove }: Town,
  outside: readonly Quarter[],
  { streets, ring, islands }: Pick<StreetFile, "streets" | "ring" | "islands">,
  known: readonly Landmark[] = [],
): Obstacles {
  const landmarks = Object.values(models);
  const rings = [...houses, ...outside].map((house) => house.ring);
  const barriers = [
    ...barriersOf(houses),
    ...barriersOf(outside),
    ...landmarks.flatMap(({ barriers }) => barriers),
    ...gardenBarriers(grove, (x, z) => ground.at(x, z)),
    ...lampBarriers(lampsOf({ streets, islands, houses: rings }), ground),
    ...standBarriers(standsOf(known), ground),
  ];
  // For somebody who flies.
  const stairs = new Map<number, number>();
  designs.forEach(({ stair }, i) => {
    // A given building has another roof.
    if (!stair || given.has(i)) return;
    stairs.set(i, barriers.push({ ring: stair.ring, low: houses[i]!.roof, high: stair.top }) - 1);
  });
  return {
    barriers,
    ksar: houses.length,
    stairs,
    floors: [
      ...landmarks.flatMap(({ floors }) => floors ?? []),
      ...floorsOfFlights(flightsOf(streets, ground, ring)),
    ],
  };
}
