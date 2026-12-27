// The basin with blue water above the Ben Zeaker cemetery. Its outline was measured on the aerial view. What it serves is
// not known. Its rim is low and plain, because no picture shows it from the side.

import type { Barrier } from "../../core/walls.ts";
import type { Point } from "../../core/shapes.ts";
import { laid } from "../shapes/building.ts";
import { colour, type Builder, type Paint } from "../shapes/builder.ts";
import { lowWall, piecesOf } from "../shapes/stones.ts";
import type { Detail } from "../shapes/masonry.ts";

const DEEP: Paint = { colour: colour("#2a62ae"), layer: "render" };
const LINING: Paint = { colour: colour("#7db4b0"), layer: "render", worn: 0.2 };
const RIM: Paint = { colour: colour("#cdbb9d"), layer: "render", worn: 0.3 };

const WATER: Point[] = [
  [-303.5, -188.5],
  [-298.5, -190.5],
  [-287.5, -189.5],
  [-266.5, -184.5],
  [-269.5, -171.5],
  [-273, -161],
  [-283, -157],
  [-286.5, -152.5],
  [-290.5, -162.5],
  [-294.5, -173.5],
];
const HIGH = 0.45;

type Land = (x: number, z: number) => number;

/** Water is level: the ground under the basin is, too (`terraces` in the corrections). */
export function basin(to: Builder, edge: Point[], land: Land, detail: Detail) {
  const level = Math.max(...edge.map((p) => land(...p)));
  laid(to, edge, () => level, LINING, { each: 60, over: 0.07 });
  laid(to, WATER, () => level, DEEP, { each: 60, over: 0.14 });
  if (detail === 2) return;
  lowWall(
    to,
    {
      line: edge,
      low: (x, z) => land(x, z) - 0.3,
      high: () => level + HIGH,
      thick: 0.35,
      closed: true,
    },
    RIM,
  );
}

/** Nobody walks into the water. */
export const basinBarriers = (edge: Point[], land: Land): Barrier[] => [
  ...piecesOf(edge, 0.35, true).map((ring) => ({
    ring,
    low: land(...ring[0]!) - 2,
    high: land(...ring[0]!) + HIGH,
  })),
  { ring: WATER, low: 500, high: 545 },
];
