// The colours of the houses outside the ksar. They follow the walls in the videos of the main roads and the roofs on the
// aerial view. A house has the same ones in all its forms.

import { chanceOf, pick, seedOf } from "../../../core/chance.ts";
import { ROAD, type Quarter } from "../../../core/houses.ts";
import { centreOf } from "../../../core/shapes.ts";
import { colour, lighter, mixed, type Colour } from "../../shapes/builder.ts";

/** Sand and cream most of all, then ochre and pink, some brown. */
const RENDERS = [
  "#cfb59e",
  "#c8b295",
  "#cec0aa",
  "#d3b48f",
  "#cba67c",
  "#cfa768",
  "#c9a68e",
  "#c09a80",
  "#ad8b72",
  "#c4a68c",
  "#b59a83",
  "#d8cbb4",
].map(colour);
/** Walls that were never rendered: grey blocks and red-brown bricks. */
const BARE = ["#a39b8e", "#988f83", "#a27f69", "#a98b70"].map(colour);
const SCREED = colour("#c3a37f");
const CONCRETE = colour("#a89d8e");
/** Many terraces are painted white against the heat. */
const WHITE = colour("#dcd3c0");

export interface Look {
  wall: Colour;
  /** Without render. */
  bare: boolean;
  roof: Colour;
  worn: number;
}

export function lookOf({ ring, kind, beside }: Quarter): Look {
  const chance = chanceOf(seedOf(...centreOf(ring), 7));
  // The panorama of 2018 shows many walls without render behind the main roads, the videos few along them.
  const bare = chance() < (beside.includes(ROAD) ? 0.1 : 0.24) && kind === "house";
  const wall = lighter(pick(bare ? BARE : RENDERS, chance()), 0.92 + 0.13 * chance());
  const share = chance();
  const roof = share < 0.24 ? WHITE : share < 0.42 ? CONCRETE : SCREED;
  return {
    wall,
    bare,
    roof: lighter(mixed(roof, wall, 0.25 * chance()), 0.92 + 0.14 * chance()),
    worn: 0.2 + 0.55 * chance(),
  };
}
