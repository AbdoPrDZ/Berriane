// The Mouloud Kacem Nait Belkacem middle school: wings of two floors around a paved court with trees.
//
// The outline was traced on the aerial view. One photograph shows a wall of the court: peach render with pink edges, tall
// white niches with round heads over a tiled foot, a deep entrance, and a climbing plant with purple flowers. The other
// sides carry plain rows of windows, as the photograph shows none of them.

import { centreOf, type Point } from "../../core/shapes.ts";
import { laid } from "../shapes/building.ts";
import { climber } from "../shapes/climber.ts";
import { colour, type Builder, type Paint } from "../shapes/builder.ts";
import { mass, sideOfRing, type Hole } from "../shapes/mass.ts";
import { block, panel, type Detail, type Face } from "../shapes/masonry.ts";
import { rooms, type Rooms } from "../shapes/rooms.ts";
import type { Make } from "./landmark.ts";

const PEACH: Paint = { colour: colour("#e4c092"), layer: "render", worn: 0.12 };
const PINK: Paint = { colour: colour("#c78f8b"), layer: "render" };
const WHITE: Paint = { colour: colour("#e8e2da"), layer: "render" };
const TILE: Paint = { colour: colour("#8f968f"), layer: "tiles" };
const ROOF: Paint = { colour: colour("#cf9d76"), layer: "worn", worn: 0.25 };
const FRAME: Paint = { colour: colour("#8d9391"), layer: "metal" };
const DOOR: Paint = { colour: colour("#6f8790"), layer: "metal" };
const PAVING: Paint = { colour: colour("#a9a69f"), layer: "tiles" };

/** Two floors of 3.4 m, and the wall around the roof. */
const FLOOR = 3.4;
const HIGH = 7;
/** Heights of the niches over the court, and how deep they are. */
const NICHE = { low: 0.05, tile: 1.25, high: 2.85, deep: 0.14 };

export const mouloudKacem: Make = (ground, sites) => {
  const land = (x: number, z: number) => ground.at(x, z);
  const [west = [], corner = [], south = [], east = [], north = [], court = []] = sites[
    "mouloud-kacem-school"
  ]!.map(({ shape }) => shape[0]!);
  /** The floor of a wing lies as high as the ground at its upper end. */
  const floorOf = (ring: Point[]) => Math.max(...ring.map((p) => land(...p))) + 0.1;
  const plain: Omit<Rooms, "count"> = {
    wide: 1.35,
    sill: 1.05,
    high: 2.45,
    kind: "glazed",
    paint: FRAME,
  };
  const door = { wide: 1.15, high: 2.25, paint: DOOR };

  // --- The wall in the photograph, on the court side of the western wing
  const base = floorOf(west);
  const top = base + HIGH;
  const inner = sideOfRing(west, 1, top, land);
  const at = (share: number) => inner.long * share;
  const niche = (share: number, wide: number, round: boolean): Hole => ({
    kind: "blind",
    paint: WHITE,
    at: at(share),
    wide,
    low: base + NICHE.low,
    high: base + (round ? NICHE.high : 3),
    deep: NICHE.deep,
    ...(round ? { arch: wide / 2 } : {}),
  });
  const rounds = [0.26, 0.38, 0.62, 0.74].map((share) => niche(share, 1.05, true));
  const wides = [0.11, 0.89].map((share) => niche(share, 2.1, false));
  const entrance: Hole = {
    kind: "door",
    paint: DOOR,
    at: at(0.5),
    wide: 2.3,
    low: base - 0.4,
    high: base + 2.75,
    deep: 1.3,
    leaves: 2,
  };
  const upper = rooms(inner, [base + FLOOR], { ...plain, count: 8 });

  const two = (ring: Point[]) => [floorOf(ring), floorOf(ring) + FLOOR];
  const side = (ring: Point[], i: number, plan: Partial<Rooms> & { count: number }) =>
    rooms(sideOfRing(ring, i, floorOf(ring) + HIGH, land), two(ring), { ...plain, door, ...plan });
  const wings: { ring: Point[]; holes: Record<number, Hole[]>; skip: number[] }[] = [
    {
      ring: west,
      holes: { 1: [...rounds, ...wides, entrance, ...upper], 3: side(west, 3, { count: 7 }) },
      skip: [2],
    },
    {
      ring: corner,
      holes: {
        1: side(corner, 1, { count: 3 }),
        4: side(corner, 4, { count: 6 }),
        5: side(corner, 5, { count: 5 }),
      },
      skip: [],
    },
    {
      ring: south,
      holes: {
        0: side(south, 0, { count: 6, doors: [2] }),
        2: side(south, 2, { count: 6 }),
      },
      skip: [],
    },
    {
      ring: east,
      holes: {
        1: side(east, 1, { count: 12 }),
        3: side(east, 3, { count: 12, doors: [2, 6, 10] }),
      },
      skip: [],
    },
    {
      ring: north,
      holes: {
        0: side(north, 0, { count: 4 }),
        2: side(north, 2, { count: 4, doors: [1] }),
      },
      skip: [],
    },
  ];
  const photographed = (to: Builder, detail: Detail) => {
    if (detail === 2) return;
    for (const { at, wide } of [...rounds, ...wides])
      panel(
        to,
        inner,
        [at - wide / 2, at + wide / 2],
        [base + NICHE.low, base + NICHE.tile],
        0.012 - NICHE.deep,
        TILE,
      );
    edges(to, inner, base);
    const { at: middle, wide, high } = entrance;
    block(
      to,
      inner,
      [middle - wide / 2 - 0.3, middle + wide / 2 + 0.3],
      [high, high + 0.45],
      [0, 0.12],
      PINK,
    );
  };
  // Beside the entrance the climbing plant reaches up to the second floor.
  const [s0, s1] = [at(0.56), at(0.71)];
  const plant = {
    outline: [
      [s0 + 0.9, base - 0.3],
      [s1 - 0.8, base - 0.3],
      [s1, base + 2.6],
      [s1 - 0.4, base + 4.6],
      [s0 + 0.8, base + 5.1],
      [s0, base + 3.4],
    ] as [number, number][],
    thick: 0.65,
    flowers: 0.34,
  };
  const middle = centreOf(court);

  return {
    draw(to, detail) {
      for (const { ring, holes, skip } of wings) {
        const roof = floorOf(ring) + HIGH;
        mass(
          to,
          land,
          { ring, holes, skip, floor: roof - 0.45, top: roof, wall: PEACH, roof: ROOF },
          detail,
        );
      }
      photographed(to, detail);
      climber(to, inner, plant, detail);
      if (detail < 2) laid(to, court, land, PAVING);
    },
    barriers: wings.map(({ ring }) => ({
      ring,
      low: Math.min(...ring.map((p) => land(...p))) - 2,
      high: floorOf(ring) + HIGH,
    })),
    marks: [
      { at: sideOfRing(west, 3, top, land).at(12, base + 3, 0.15), about: 0 },
      { at: inner.at(at(0.26), base + 3.4, 0.2), about: 1 },
      { at: sideOfRing(east, 1, 0, land).at(20, floorOf(east) + 3.2, 0.15), about: 2 },
    ],
    views: [
      { eye: inner.at(at(0.2), base + 1.6, 4), to: inner.at(at(0.75), base + 2, 0) },
      { eye: [middle[0] + 8, base + 24, middle[1] + 42], to: [middle[0], base + 2, middle[1]] },
    ],
  };
};

/** Pink pilasters that divide the wall, as in the photograph. */
function edges(to: Builder, face: Face, base: number) {
  for (const share of [0.045, 0.175, 0.44, 0.56, 0.825, 0.955]) {
    const s = face.long * share;
    block(to, face, [s - 0.09, s + 0.09], [face.foot(s) - 0.3, base + 3.25], [0, 0.05], PINK);
  }
}
