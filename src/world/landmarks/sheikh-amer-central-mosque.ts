// The Sheikh Amer Central mosque: a hall under one white roof, turned to the direction of prayer, and the long wing of its
// school along the northern street.
//
// It is known from above only. The walls stand where the aerial view shows them, with plain windows. No picture shows a
// minaret, a dome or an entrance, so none is built.

import { centreOf, type Point } from "../../core/shapes.ts";
import { laid } from "../shapes/building.ts";
import { colour, type Paint } from "../shapes/builder.ts";
import { mass, sideOfRing, type Hole } from "../shapes/mass.ts";
import { block } from "../shapes/masonry.ts";
import { rooms, type Rooms } from "../shapes/rooms.ts";
import type { Make } from "./landmark.ts";

const LIME: Paint = { colour: colour("#e2cfa9"), layer: "render", worn: 0.18 };
const FOOT: Paint = { colour: colour("#d3b98e"), layer: "render", worn: 0.3 };
const WHITE: Paint = { colour: colour("#f1ead8"), layer: "worn", worn: 0.1 };
const ROOF: Paint = { colour: colour("#d59f76"), layer: "worn", worn: 0.25 };
const FRAME: Paint = { colour: colour("#7c8f84"), layer: "metal" };
const DOOR: Paint = { colour: colour("#6f5138"), layer: "wood" };
const PAVING: Paint = { colour: colour("#d9ceb8"), layer: "tiles" };

const HIGH = { hall: 8, wing: 7.6 };
const FLOOR = 3.6;

export const sheikhAmerCentral: Make = (ground, sites) => {
  const land = (x: number, z: number) => ground.at(x, z);
  const [hall = [], long = [], short = [], court = []] = sites["sheikh-amer-central-mosque"]!.map(
    ({ shape }) => shape[0]!,
  );
  const floorOf = (ring: Point[]) => Math.max(...ring.map((p) => land(...p))) + 0.15;
  const [hallFloor, longFloor, shortFloor] = [hall, long, short].map(floorOf) as [
    number,
    number,
    number,
  ];
  const top = hallFloor + HIGH.hall;
  // The hall is one high room: one row of tall windows, high above the street.
  const tall: Omit<Rooms, "count"> = {
    wide: 0.9,
    sill: 3.4,
    high: 5.4,
    kind: "glazed",
    paint: FRAME,
  };
  const classes: Omit<Rooms, "count"> = {
    wide: 1.3,
    sill: 1.1,
    high: 2.5,
    kind: "glazed",
    paint: FRAME,
    door: { wide: 1.1, high: 2.25, paint: DOOR },
  };
  const hallSide = (i: number, count: number) =>
    rooms(sideOfRing(hall, i, top, land), [hallFloor], { ...tall, count });
  const wing = (
    ring: Point[],
    floor: number,
    i: number,
    plan: Partial<Rooms> & { count: number },
  ) =>
    rooms(sideOfRing(ring, i, floor + HIGH.wing, land), [floor, floor + FLOOR], {
      ...classes,
      ...plan,
    });
  const parts: { ring: Point[]; top: number; roof: Paint; holes: Record<number, Hole[]> }[] = [
    {
      ring: hall,
      top,
      roof: WHITE,
      holes: { 0: hallSide(0, 5), 1: hallSide(1, 10), 3: hallSide(3, 5) },
    },
    {
      ring: long,
      top: longFloor + HIGH.wing,
      roof: ROOF,
      holes: {
        0: wing(long, longFloor, 0, { count: 15 }),
        1: wing(long, longFloor, 1, { count: 3 }),
        2: wing(long, longFloor, 2, { count: 15, doors: [4, 7] }),
        3: wing(long, longFloor, 3, { count: 3 }),
      },
    },
    {
      ring: short,
      top: shortFloor + HIGH.wing,
      roof: ROOF,
      holes: { 3: wing(short, shortFloor, 3, { count: 4 }) },
    },
  ];
  const middle = centreOf(hall);

  return {
    draw(to, detail) {
      for (const { ring, top, roof, holes } of parts) {
        mass(
          to,
          land,
          {
            ring,
            holes,
            floor: top - 0.7,
            top,
            wall: LIME,
            roof,
            foot: { high: 1, paint: FOOT },
          },
          detail,
        );
        if (detail === 2) continue;
        ring.forEach((_, i) => {
          const face = sideOfRing(ring, i, top, land);
          block(to, face, [-0.04, face.long + 0.04], [top - 0.14, top + 0.02], [0, 0.06], LIME);
        });
      }
      if (detail < 2) laid(to, court, land, PAVING);
    },
    barriers: parts.map(({ ring, top }) => ({ ring, low: top - 11, high: top })),
    marks: [
      { at: [middle[0], top + 1.2, middle[1]], about: 0 },
      { at: sideOfRing(hall, 3, top, land).at(9, hallFloor + 3, 0.15), about: 1 },
    ],
    views: [
      {
        eye: [1196, land(1196, -98) + 1.7, -98],
        to: sideOfRing(hall, 3, top, land).at(9, hallFloor + 4, 0),
      },
      { eye: [1180, top + 24, -70], to: [middle[0], hallFloor + 3, middle[1]] },
    ],
  };
};
