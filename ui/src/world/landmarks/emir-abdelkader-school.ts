// The Emir Abdelkader school: low wings around a court with old trees.
//
// Only the aerial view shows it, so the wings have their true outline and place, one floor, and plain rows of windows.
// Nothing else is added.

import { centreOf, type Point } from "../../core/shapes.ts";
import { laid } from "../shapes/building.ts";
import { colour, type Paint } from "../shapes/builder.ts";
import { mass, sideOfRing } from "../shapes/mass.ts";
import { block, straight } from "../shapes/masonry.ts";
import { rooms, type Rooms } from "../shapes/rooms.ts";
import type { Make } from "./landmark.ts";

const SAND: Paint = { colour: colour("#d8c39c"), layer: "render", worn: 0.3 };
const FOOT: Paint = { colour: colour("#a78a68"), layer: "render", worn: 0.4 };
const ROOF: Paint = { colour: colour("#d2a07a"), layer: "worn", worn: 0.3 };
const PALE: Paint = { colour: colour("#e6d9bf"), layer: "worn", worn: 0.2 };
const SHUTTER: Paint = { colour: colour("#7d8f86"), layer: "wood" };
const DOOR: Paint = { colour: colour("#6d7f78"), layer: "wood" };
const EARTH: Paint = { colour: colour("#c0a98a"), layer: "worn", worn: 0.3 };

const HIGH = { wing: 4.4, hall: 5.2, small: 3, wall: 2.4 };

export const emirAbdelkader: Make = (ground, sites) => {
  const land = (x: number, z: number) => ground.at(x, z);
  const [north = [], street = [], hall = [], small = [], whole = []] = sites[
    "emir-abdelkader-school"
  ]!.map(({ shape }) => shape[0]!);
  const floorOf = (ring: Point[]) => Math.max(...ring.map((p) => land(...p))) + 0.1;
  const plan: Omit<Rooms, "count"> = {
    wide: 1.25,
    sill: 1.1,
    high: 2.45,
    kind: "shutters",
    paint: SHUTTER,
    door: { wide: 1.1, high: 2.2, paint: DOOR },
  };
  const wing = (
    ring: Point[],
    high: number,
    sides: Record<number, Partial<Rooms> & { count: number }>,
    roof: Paint = ROOF,
  ) => {
    const floor = floorOf(ring);
    const top = floor + high;
    const holes = Object.fromEntries(
      Object.entries(sides).map(([i, own]) => [
        i,
        rooms(sideOfRing(ring, Number(i), top, land), [floor], { ...plan, ...own }),
      ]),
    );
    return { ring, holes, top, roof };
  };
  const wings = [
    wing(north, HIGH.wing, { 0: { count: 6 }, 1: { count: 3 }, 2: { count: 7, doors: [1, 5] } }),
    wing(street, HIGH.wing, { 1: { count: 11 }, 3: { count: 11, doors: [2, 5, 8] } }),
    wing(
      hall,
      HIGH.hall,
      { 0: { count: 6, doors: [2, 3] }, 2: { count: 5 }, 3: { count: 5 } },
      PALE,
    ),
    wing(small, HIGH.small, { 1: { count: 1, doors: [0] } }, PALE),
  ];
  // The wall around the court, where no wing stands: in the west, and beside the entrance in the south-east.
  const [northWest, , , southEast, southWest] = whole;
  const walls = [
    straight(southWest!, northWest!, 0, land),
    straight(southEast!, southWest!, 0, land),
  ];
  const middle = centreOf(whole);

  return {
    draw(to, detail) {
      for (const { ring, holes, top, roof } of wings)
        mass(
          to,
          land,
          {
            ring,
            holes,
            floor: top - 0.4,
            top,
            wall: SAND,
            roof,
            foot: { high: 0.9, paint: FOOT },
          },
          detail,
        );
      for (const wall of walls) {
        const top = Math.max(wall.foot(0), wall.foot(wall.long)) + HIGH.wall;
        const low = Math.min(wall.foot(0), wall.foot(wall.long)) - 1;
        block(to, wall, [0, wall.long], [low, top], [-0.25, 0], SAND);
        const back = straight(
          [wall.at(wall.long, 0, -0.25)[0], wall.at(wall.long, 0, -0.25)[2]],
          [wall.at(0, 0, -0.25)[0], wall.at(0, 0, -0.25)[2]],
          top,
          land,
        );
        block(to, back, [0, back.long], [low, top], [-0.02, 0], SAND, []);
      }
      if (detail < 2) laid(to, [...whole], land, EARTH, { over: 0.04 });
    },
    barriers: [
      ...wings.map(({ ring, top }) => ({ ring, low: top - 9, high: top })),
      ...walls.map((wall) => {
        const corner = (s: number, out: number): [number, number] => {
          const [x, , z] = wall.at(s, 0, out);
          return [x, z];
        };
        return {
          ring: [corner(0, 0), corner(wall.long, 0), corner(wall.long, -0.25), corner(0, -0.25)],
          low: 530,
          high: Math.max(wall.foot(0), wall.foot(wall.long)) + HIGH.wall,
        };
      }),
    ],
    marks: [{ at: sideOfRing(street, 1, 0, land).at(20, floorOf(street) + 3.4, 0.15), about: 0 }],
    views: [
      {
        eye: [-203, land(-203, 175) + 1.7, 175],
        to: sideOfRing(street, 1, 0, land).at(14, floorOf(street) + 1.8, 0),
      },
      {
        eye: [middle[0] + 30, floorOf(north) + 26, middle[1] + 45],
        to: [middle[0], 535, middle[1]],
      },
    ],
  };
};
