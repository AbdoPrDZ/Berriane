// The new El Feth school: the long wing with its arcade on a level yard, two pink-brown buildings that go down the slope
// in the east, and the tall wall that holds the yard.
//
// The arcade was measured in a photograph from the yard. The eastern sides of the other buildings, their windows and all
// heights come from the panorama of 2018, the outlines from the aerial view. Sides that no picture shows stay plain.

import type { Point } from "../../core/shapes.ts";
import type { Floor } from "../../core/walk.ts";
import type { Barrier } from "../../core/walls.ts";
import { otherSide } from "../shapes/building.ts";
import { colour, type Builder, type Paint } from "../shapes/builder.ts";
import { mass, sideOfRing, type Hole } from "../shapes/mass.ts";
import { block, fill, panel, prism, straight, type Detail, type Face } from "../shapes/masonry.ts";
import { holesOf, panes, single, type Pane } from "../shapes/panes.ts";
import { wing } from "./el-feth-arcade.ts";
import type { Make } from "./landmark.ts";

const PINK: Paint = { colour: colour("#b07f69"), layer: "render", worn: 0.22 };
const BASE: Paint = { colour: colour("#7c6c61"), layer: "render", worn: 0.4 };
const WALL: Paint = { colour: colour("#b88a6c"), layer: "render", worn: 0.35 };
const PALE: Paint = { colour: colour("#d9ccb8"), layer: "render" };
const WHITE: Paint = { colour: colour("#e6dfd2"), layer: "render" };
const FRAME: Paint = { colour: colour("#8d8f8d"), layer: "metal" };
const DOOR: Paint = { colour: colour("#5f7f93"), layer: "metal" };
const ROOF: Paint = { colour: colour("#c99a72"), layer: "worn", worn: 0.3 };
const CONCRETE: Paint = { colour: colour("#c9bda8"), layer: "worn", worn: 0.2 };
const SOIL: Paint = { colour: colour("#cdb595"), layer: "soil" };

/** Heights in metres above the sea, from the panorama. */
const YARD = 543;
const ROOFS = { block: 550.9, north: 552.3, south: 544.4, stairs: 553.8 };
const HOLD = { top: 543.8, parapet: 542.1, buttress: 541.85 };
/** The rows of windows: lower and upper edge of their white panels. */
const BLOCK_ROWS = { top: [545.2, 547.1], middle: [541.15, 543.2], low: [537.35, 539.35] } as const;
const NORTH_ROWS = [
  [547.35, 549.5],
  [542.9, 545.1],
] as const;

type Row = readonly [number, number];

export const newElFeth: Make = (ground, sites) => {
  const land = (x: number, z: number) => ground.at(x, z);
  const [long = [], north = [], tall = [], south = []] = sites["el-feth-new"]!.map(
    ({ shape }) => shape[0]!,
  );
  const arcade = wing({ ring: long, yard: YARD, land });

  // --- The building with four floors
  const east = sideOfRing(tall, 1, ROOFS.block, land);
  const columns = [2.4, 6, 9.5, 13.1, 16.8, 20.4];
  const one = (row: Row) => (at: number) => single(at, [...row], 0.85);
  const special = (row: Row): Pane[] => [
    ...[2.4, 6, 13.1, 16.8].map(one(row)),
    {
      at: 9.5,
      wide: 3.1,
      low: row[0],
      high: row[1],
      arches: [{ at: 9.5, wide: 2.4, low: row[0] + 0.25, high: row[1] - 0.2, arch: 1.2 }],
    },
    {
      at: 20.4,
      wide: 3.1,
      low: row[0],
      high: row[1],
      arches: [-0.95, 0, 0.95].map((off) => ({
        at: 20.4 + off,
        wide: 0.66,
        low: row[0] + 0.3,
        high: row[1] - (off ? 0.45 : 0.2),
      })),
    },
  ];
  const eastPanes = [
    ...columns.map(one(BLOCK_ROWS.top)),
    ...special(BLOCK_ROWS.middle),
    ...special(BLOCK_ROWS.low),
  ];
  const ground4 = columns.map((at): Hole => ({
    kind: "barred",
    paint: FRAME,
    at,
    wide: 1.4,
    low: 534.3,
    high: 535.4,
    deep: 0.2,
    edge: { wide: 0.18, paint: WHITE },
  }));
  const shaded = sideOfRing(tall, 0, ROOFS.block, land);
  const pairs = (row: Row) =>
    [3.1, 9.6, 16.3, 22.7]
      .flatMap((at) => [at - 1.15, at + 1.15])
      .map((at) => single(at, [...row], 0.8));
  const shadedPanes = [...pairs([545.4, 547.4]), ...pairs([541.4, 543.3])];

  // --- The northern wing
  const northEast = sideOfRing(north, 1, ROOFS.north, land);
  const narrow = [
    [11.1, 0.85],
    [7.9, 0.5],
    [5.7, 0.6],
    [4.1, 0.6],
    [1.6, 0.6],
  ] as const;
  const twin = (at: number, [low, high]: Row): Pane => ({
    at,
    wide: 3,
    low,
    high,
    arches: [-0.92, 0.92].map((off) => ({
      at: at + off,
      wide: 0.92,
      low: low + 0.18,
      high: high - 0.2,
    })),
  });
  const northPanes = [
    ...NORTH_ROWS.flatMap((row) => [
      ...[23.2, 18.9, 14.7].map((at) => twin(at, row)),
      ...narrow.map(([at, wide]) => single(at, [...row], wide, 0.17)),
    ]),
    single(23.9, [539, 540.85], 0.75),
    single(22.2, [539, 540.85], 0.75),
  ];
  const lowDoor: Hole = {
    kind: "door",
    paint: DOOR,
    at: 19.6,
    wide: 1.2,
    low: northEast.foot(19.6) + 0.1,
    high: northEast.foot(19.6) + 2.6,
    deep: 0.2,
    edge: { wide: 0.2, paint: WHITE },
  };
  // Its side on the yard, as far as the photograph of the arcade shows it.
  const onYard = sideOfRing(north, 2, ROOFS.north, land);
  const along = (metres: number) => onYard.long - metres;
  const yardPanes = [2.4, 8, 10, 12, 15.3, 18.5].map((at) =>
    single(along(at), [YARD + 5.1, YARD + 6.6], 0.6, 0.18),
  );
  const yardHoles: Hole[] = [
    {
      kind: "door",
      paint: DOOR,
      at: along(6.2),
      wide: 1.3,
      low: YARD + 0.05,
      high: YARD + 2.4,
      deep: 0.2,
      edge: { wide: 0.18, paint: WHITE },
    },
    {
      kind: "barred",
      paint: FRAME,
      at: along(8.8),
      wide: 1.1,
      low: YARD + 1.2,
      high: YARD + 2.3,
      deep: 0.2,
      edge: { wide: 0.15, paint: WHITE },
    },
  ];

  // --- Walls of the yard: the tall one in the east, and one between the two buildings
  const corner = tall[3]!;
  const bend: Point = [249.6, 152];
  const end: Point = [248, 175.5];
  const hold = [straight(corner, bend, HOLD.top, land), straight(bend, end, HOLD.top, land)];
  const northLine: [Point, Point] = [[246.5, 115.4], tall[0]!];
  const gap: [Point, Point] = [north[2]!, tall[1]!];
  const before: [Point, Point] = [northEast.at(10.7, 0, 2.6), northEast.at(19.8, 0, 2.6)].map(
    ([x, , z]): Point => [x, z],
  ) as [Point, Point];
  const strip: Point[] = [
    [242.3, 115],
    northLine[0],
    tall[0]!,
    corner,
    bend,
    end,
    [242.8, 175.5],
    [243, 152],
    [241.3, 146],
  ];

  const paved: Point[] = [
    ...([2, 93.3] as const).map((s): Point => {
      const [x, , z] = arcade.face.at(s, 0, 0.1);
      return [x, z];
    }),
    [230.5, 196],
    [238.5, 194],
    [241.2, 175.5],
    [241.4, 152],
    [240, 146],
    [241.8, 115],
  ];

  const low = 526;
  const thin = ([a, b]: readonly [Point, Point], high: number): Barrier => {
    const [ux, uz] = [b[0] - a[0], b[1] - a[1]];
    const size = Math.hypot(ux, uz) / 0.3;
    const [nx, nz] = [-uz / size, ux / size];
    return {
      ring: [a, b, [b[0] + nx, b[1] + nz], [a[0] + nx, a[1] + nz]],
      low,
      high,
    };
  };

  return {
    draw(to, detail) {
      arcade.draw(to, detail);
      const [s0, s1] = [38.6, 43.2];
      stairs(to, arcade.face, [s0, s1], land, detail);

      mass(
        to,
        land,
        {
          ring: tall,
          floor: ROOFS.block - 0.5,
          top: ROOFS.block,
          wall: PINK,
          roof: ROOF,
          holes: {
            0: holesOf(shadedPanes, FRAME, WHITE),
            1: [...holesOf(eastPanes, FRAME, WHITE), ...ground4],
          },
        },
        detail,
      );
      panes(to, east, eastPanes, WHITE, detail);
      panes(to, shaded, shadedPanes, WHITE, detail);
      base(to, east, 533.9);
      for (const at of columns) crenel(to, east, at, 1.9);
      if (detail < 2)
        for (const s of [6.35, 12.95, 19.5])
          block(to, shaded, [s - 0.15, s + 0.15], [536, ROOFS.block - 0.5], [0, 0.08], PINK);

      mass(
        to,
        land,
        {
          ring: north,
          floor: ROOFS.north - 0.5,
          top: ROOFS.north,
          wall: PINK,
          roof: ROOF,
          holes: {
            1: [...holesOf(northPanes, FRAME, WHITE), lowDoor],
            2: [...holesOf(yardPanes, FRAME, WHITE), ...yardHoles],
          },
        },
        detail,
      );
      panes(to, northEast, northPanes, WHITE, detail);
      panes(to, onYard, yardPanes, WHITE, detail);
      for (const at of [23.2, 18.9, 14.7, 9.2, 1.9]) crenel(to, northEast, at, 2.4);
      if (detail === 0)
        for (const [y0] of NORTH_ROWS)
          for (const at of [23.2, 18.9, 14.7])
            panel(to, northEast, [at - 0.2, at + 0.2], [y0, y0 + 1.25], 0.035, PINK);
      if (detail < 2) block(to, northEast, [0, northEast.long], [541.35, 541.48], [0, 0.05], PALE);

      mass(
        to,
        land,
        { ring: south, floor: ROOFS.south - 0.3, top: ROOFS.south, wall: WALL, roof: ROOF },
        detail,
      );

      // --- The yard and its walls
      to.level(strip, YARD + 0.03, SOIL);
      to.level(paved, YARD + 0.045, CONCRETE);
      supporting(to, hold as [Face, Face], detail);
      for (const [[a, b], top] of [
        [northLine, HOLD.top],
        [gap, 539.8],
        [before, 540],
      ] as const)
        freeWall(to, a, b, top, land);
    },
    barriers: [
      ...arcade.barriers,
      { ring: tall, low, high: ROOFS.block },
      { ring: north, low, high: ROOFS.north },
      { ring: south, low, high: ROOFS.south },
      thin([corner, bend], HOLD.top),
      thin([bend, end], HOLD.top),
      thin(northLine, HOLD.top),
      thin(gap, 539.8),
      thin(before, 540),
    ],
    floors: [...arcade.floors, level(strip, YARD + 0.03)],
    marks: [
      { at: arcade.face.at(48, YARD + 8, 0.2), about: 0 },
      { at: sideOfRing(long, 3, YARD + 8, land).at(45, YARD + 5, 0.15), about: 1 },
      { at: sideOfRing(tall, 2, ROOFS.block, land).at(12, 543, 0.15), about: 2 },
    ],
    views: [
      { eye: arcade.face.at(91.5, YARD + 1.65, 3.4), to: arcade.face.at(70, YARD + 4, 0) },
      { eye: [330, 548, 118], to: [262, 543, 132] },
    ],
  };
};

const level = (ring: Point[], y: number): Floor => ({ ring, heights: ring.map(() => y) });

/** Pale pieces on the edge of the roof, one over each column of windows. */
function crenel(to: Builder, face: Face, at: number, wide: number) {
  const [low, high] = [face.top - 0.42, face.top + 0.05];
  block(to, face, [at - wide / 2, at + wide / 2], [low, high], [-0.2, 0.05], PALE);
}

/** The dark foot of the tall building, under one level line. */
function base(to: Builder, face: Face, top: number) {
  const outline: Point[] = [
    [0, face.foot(0) - 0.5],
    [face.long, face.foot(face.long) - 0.5],
    [face.long, top],
    [0, Math.max(top, face.foot(0) - 0.4)],
  ];
  fill(to, face, outline, BASE, { out: 0.03 });
}

/** The small box over the stairs, on the roof of the class rooms. */
function stairs(
  to: Builder,
  face: Face,
  [s0, s1]: [number, number],
  land: (x: number, z: number) => number,
  detail: Detail,
) {
  const at = (s: number, out: number): Point => {
    const [x, , z] = face.at(s, 0, out);
    return [x, z];
  };
  const ring = [at(s0, -2.75), at(s1, -2.75), at(s1, -7), at(s0, -7)];
  mass(
    to,
    land,
    { ring, floor: ROOFS.stairs - 0.2, top: ROOFS.stairs, wall: WALL, roof: ROOF },
    detail,
  );
}

/** The tall wall in the east: a parapet of another colour on top, two buttresses, and an end that follows the rock. */
function supporting(to: Builder, [first, second]: [Face, Face], detail: Detail) {
  const bands = [
    [HOLD.parapet, WALL],
    [HOLD.top, { ...WALL, colour: colour("#c0977b") }],
  ] as const;
  for (const face of [first, second]) {
    let from = 530;
    for (const [until, paint] of bands) {
      // The end of the second wall leans: it goes down along the slope.
      const lean = face === second ? 0.85 : 0;
      const outline: Point[] = [
        [0, from],
        [face.long + (HOLD.top - from) * lean, from],
        [face.long + (HOLD.top - until) * lean, until],
        [0, until],
      ];
      fill(to, face, outline, paint);
      from = until;
    }
    const back = otherSide(face, 0.3);
    panel(to, back, [0, back.long], [YARD - 0.2, HOLD.top], 0, WALL);
    block(to, face, [0, face.long], [HOLD.top - 0.02, HOLD.top + 0.06], [-0.34, 0.04], PALE);
  }
  if (detail === 2) return;
  for (const s of [9.3, 13.2])
    block(to, second, [s - 0.85, s + 0.85], [530, HOLD.buttress], [0, 1.2], WALL);
}

/** A wall that stands free, with both of its sides. */
function freeWall(
  to: Builder,
  a: Point,
  b: Point,
  top: number,
  land: (x: number, z: number) => number,
) {
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const [nx, nz] = [(-(b[1] - a[1]) / long) * 0.25, ((b[0] - a[0]) / long) * 0.25];
  const ring: Point[] = [a, b, [b[0] + nx, b[1] + nz], [a[0] + nx, a[1] + nz]];
  prism(to, ring, Math.min(land(...a), land(...b)) - 1.5, top, WALL);
}
