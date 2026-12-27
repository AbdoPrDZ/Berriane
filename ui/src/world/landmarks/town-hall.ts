// The town hall: a main building of two floors beside the main road, a lower part around a small court, and rooms along the
// southern edge of its ground, with trees between them.
//
// No photograph was found. The outline comes from the aerial view, the height of the main building from its shade. Windows
// and doors are set in plain rows, and nothing else is added.

import type { Point } from "../../core/shapes.ts";
import { laid } from "../shapes/building.ts";
import { colour, type Paint } from "../shapes/builder.ts";
import { mass, sideOfRing, type Mass } from "../shapes/mass.ts";
import { block } from "../shapes/masonry.ts";
import { rooms, type Rooms } from "../shapes/rooms.ts";
import type { Make } from "./landmark.ts";

const CREAM: Paint = { colour: colour("#e6e0d2"), layer: "render", worn: 0.16 };
const FOOT: Paint = { colour: colour("#a9a294"), layer: "render", worn: 0.3 };
const ROOF: Paint = { colour: colour("#d3a077"), layer: "worn", worn: 0.3 };
const FRAME: Paint = { colour: colour("#e9e6dd"), layer: "metal" };
const DOOR: Paint = { colour: colour("#6b4d36"), layer: "wood" };
const PAVING: Paint = { colour: colour("#bdb09a"), layer: "worn", worn: 0.2 };

const FLOOR = 3.5;
const HIGH = { main: 7.7, court: 7, east: 6, small: 4, row: 3.6 };
/** The small court with its tree: how far it lies inside the second part. */
const COURT: Point[] = [
  [-94.3, 328.2],
  [-88.6, 325.4],
  [-86, 331],
  [-91.6, 333.8],
];

export const townHall: Make = (ground, sites) => {
  const land = (x: number, z: number) => ground.at(x, z);
  const [main = [], second = [], east = [], small = [], row = [], whole = []] = sites[
    "town-hall"
  ]!.map(({ shape }) => shape[0]!);
  const floorOf = (ring: Point[]) => Math.max(...ring.map((p) => land(...p))) + 0.15;
  const plan: Omit<Rooms, "count"> = {
    wide: 1.2,
    sill: 0.95,
    high: 2.4,
    kind: "glazed",
    paint: FRAME,
    door: { wide: 1.1, high: 2.25, paint: DOOR },
  };
  const part = (
    ring: Point[],
    high: number,
    floors: number,
    sides: Record<number, Partial<Rooms> & { count: number }>,
  ) => {
    const base = floorOf(ring);
    const top = base + high;
    const levels = Array.from({ length: floors }, (_, k) => base + k * FLOOR);
    const holes: NonNullable<Mass["holes"]> = Object.fromEntries(
      Object.entries(sides).map(([i, own]) => [
        i,
        rooms(sideOfRing(ring, Number(i), top, land), levels, { ...plan, ...own }),
      ]),
    );
    return { ring, holes, top };
  };
  const wide = { wide: 2, high: 2.7, paint: DOOR, leaves: 2 };
  const parts = [
    part(main, HIGH.main, 2, {
      0: { count: 9, doors: [4], door: wide },
      3: { count: 6 },
      4: { count: 9 },
    }),
    part(second, HIGH.court, 2, { 0: { count: 4 }, 1: { count: 5 }, 2: { count: 4 } }),
    part(east, HIGH.east, 1, { 0: { count: 3 }, 1: { count: 7 }, 3: { count: 7, doors: [3] } }),
    part(small, HIGH.small, 1, { 0: { count: 3, doors: [1] }, 1: { count: 2 } }),
    part(row, HIGH.row, 1, { 0: { count: 11, doors: [1, 3, 5, 7, 9] } }),
  ];
  const front = sideOfRing(main, 0, 0, land);
  const base = floorOf(main);
  const roof = floorOf(second) + HIGH.court;

  return {
    draw(to, detail) {
      for (const { ring, holes, top } of parts) {
        const isSecond = ring === second;
        const walls = { ring, holes, floor: top - 0.5, top, wall: CREAM, roof: ROOF };
        mass(to, land, { ...walls, foot: { high: 0.8, paint: FOOT } }, detail);
        if (isSecond) {
          // From above the court is a dark opening in the roof; its tree stands in it.
          to.level(COURT, top - 0.46, { colour: colour("#5d5344"), layer: "worn" });
          if (detail < 2)
            COURT.forEach((a, i) => {
              const b = COURT[(i + 1) % 4]!;
              to.upright(a, b, top - 0.5, top + 0.1, CREAM);
              to.upright(b, a, top - 0.5, top + 0.1, CREAM);
            });
        }
        if (detail === 2) continue;
        ring.forEach((_, i) => {
          const face = sideOfRing(ring, i, top, land);
          block(to, face, [-0.05, face.long + 0.05], [top - 0.2, top + 0.02], [0, 0.08], CREAM);
        });
      }
      if (detail < 2) laid(to, whole, land, PAVING, { over: 0.04 });
    },
    barriers: parts.map(({ ring, top }) => ({ ring, low: top - 11, high: top })),
    marks: [{ at: front.at(front.long / 2, base + 3.3, 0.2), about: 0 }],
    views: [
      { eye: [-122, land(-122, 306) + 1.7, 306], to: front.at(front.long / 2, base + 3, 0) },
      { eye: [-60, base + 26, 372], to: [-96, roof - 5, 336] },
    ],
  };
};
