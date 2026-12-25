// The large ochre house on the slope by the inner road, which a point on the map names as the house of weddings.
//
// Its eastern side was read off the photograph from the palm grove: two rows of tall narrow windows in groups, a flat roof,
// and a lower side to the north with one row and a door under an awning. The outline comes from the aerial view. The
// western side is not known and stays plain.

import { centreOf, type Point } from "../../core/shapes.ts";
import { colour, type Paint } from "../shapes/builder.ts";
import { canopy } from "../shapes/joinery.ts";
import { mass, sideOfRing, type Hole } from "../shapes/mass.ts";
import { block } from "../shapes/masonry.ts";
import type { Make } from "./landmark.ts";

const OCHRE: Paint = { colour: colour("#c4925f"), layer: "render", worn: 0.28 };
const PALE: Paint = { colour: colour("#dccdb4"), layer: "render", worn: 0.2 };
const EARTH: Paint = { colour: colour("#c99669"), layer: "worn", worn: 0.3 };
const FRAME: Paint = { colour: colour("#5c5148"), layer: "metal" };
const DOOR: Paint = { colour: colour("#5d4635"), layer: "wood" };
const BLUE: Paint = { colour: colour("#7f9fb0"), layer: "metal" };

/** Heights in metres above the sea: the roof was measured in the photograph, the second one is an estimate. */
const ROOFS = { main: 542.5, second: 546.8 };
const UPPER = [537.3, 539.1] as const;
const LOWER = [534.35, 535.55] as const;
/** Groups of windows: from, to in metres along the eastern side, and how many. */
const GROUPS = [
  [0.4, 5.6, 6],
  [7, 10.7, 4],
  [12.7, 15.2, 3],
  [17.5, 20.3, 3],
  [22.6, 25.4, 3],
  [27.4, 30.8, 4],
] as const;

export const weddingHall: Make = (ground, sites) => {
  const land = (x: number, z: number) => ground.at(x, z);
  const [main = [], second = []] = sites["wedding-hall"]!.map(({ shape }) => shape[0]!) as [
    Point[],
    Point[],
  ];
  const east = sideOfRing(main, 1, ROOFS.main, land);
  const north = sideOfRing(main, 0, ROOFS.main, land);
  const slit = (at: number, [low, high]: readonly [number, number], wide = 0.55): Hole => ({
    kind: "glazed",
    paint: FRAME,
    at,
    wide,
    low,
    high,
    deep: 0.2,
    leaves: 1,
  });
  const inGroups = (row: readonly [number, number], groups: readonly (typeof GROUPS)[number][]) =>
    groups.flatMap(([from, to, count]) =>
      Array.from({ length: count }, (_, i) => slit(from + ((to - from) * i) / (count - 1), row)),
    );
  const eastHoles = [...inGroups(UPPER, GROUPS), ...inGroups(LOWER, GROUPS.slice(0, 3))].filter(
    ({ at, low }) => low > east.foot(at) + 0.25,
  );
  const door: Hole = {
    kind: "door",
    paint: DOOR,
    at: 26,
    wide: 1.9,
    low: north.foot(26) + 0.1,
    high: north.foot(26) + 2.6,
    deep: 0.25,
    leaves: 2,
  };
  const northHoles = [
    ...Array.from({ length: 8 }, (_, i) => slit(5.2 + i * 2.1, [540.3, 541.3])),
    door,
  ];
  const middle = centreOf(main);

  return {
    draw(to, detail) {
      mass(
        to,
        land,
        {
          ring: main,
          floor: ROOFS.main - 0.4,
          top: ROOFS.main,
          wall: OCHRE,
          roof: EARTH,
          holes: { 0: northHoles, 1: eastHoles },
        },
        detail,
      );
      if (detail < 2)
        block(to, east, [0, east.long], [ROOFS.main - 0.2, ROOFS.main + 0.02], [0, 0.1], OCHRE);
      canopy(to, north, { at: door.at, wide: 2.8, y: door.high + 0.5, deep: 1 }, BLUE, detail);
      mass(
        to,
        land,
        {
          ring: second,
          floor: ROOFS.second - 0.6,
          top: ROOFS.second,
          wall: PALE,
          roof: EARTH,
        },
        detail,
      );
    },
    barriers: [
      // The slope in the west is as high as this roof. Nobody steps onto it from there.
      { ring: main, low: 528, high: ROOFS.main + 3 },
      { ring: second, low: 530, high: ROOFS.second },
    ],
    marks: [
      { at: [middle[0], ROOFS.main + 1.2, middle[1]], about: 0 },
      { at: sideOfRing(main, 3, ROOFS.main, land).at(14, ROOFS.main - 0.8, 0.15), about: 1 },
      { at: [centreOf(second)[0], ROOFS.second + 1.2, centreOf(second)[1]], about: 2 },
    ],
    views: [
      { eye: [205, land(205, -128) + 1.7, -128], to: east.at(16, 538, 0) },
      { eye: [232, 552, -160], to: [165, 538, -112] },
    ],
  };
};
