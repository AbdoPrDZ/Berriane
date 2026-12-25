// The Taqeblit mosque: one long low hall between two streets, ochre walls with a darker foot, a deep porch on the eastern
// street, and white lamps along the edges of its white roof.
//
// The eastern side was measured in a photograph of the street and in the panorama of 2018, the outline on the aerial view.
// No picture shows the other sides: they stay plain. No minaret is seen in any picture.

import { centreOf, type Point } from "../../core/shapes.ts";
import { pavement, spot } from "../shapes/building.ts";
import { colour, type Builder, type Paint, type Place } from "../shapes/builder.ts";
import { bar } from "../shapes/joinery.ts";
import { front, mass, sideOfRing, type Hole } from "../shapes/mass.ts";
import { block, circle, panel, turnedBody, type Detail, type Face } from "../shapes/masonry.ts";
import type { Make } from "./landmark.ts";
import { BROWN, OCHRE } from "./taqeblit-paints.ts";
import { beforePorch, drawPorch, porchGround, type Porch } from "./taqeblit-porch.ts";

const ROOF: Paint = { colour: colour("#f0e8d4"), layer: "worn", worn: 0.12 };
const WHITE: Paint = { colour: colour("#e6e6e0"), layer: "render" };
const PALE_BLUE: Paint = { colour: colour("#c9d9dc"), layer: "render" };
const GREEN: Paint = { colour: colour("#3f8f6c"), layer: "metal" };
const FRAME: Paint = { colour: colour("#9fb4bb"), layer: "metal" };
const JOINT: Paint = { colour: colour("#ab8450"), layer: "render" };
const RED: Paint = { colour: colour("#a8403a"), layer: "render" };
const FLAG_GREEN: Paint = { colour: colour("#3d8f63"), layer: "render" };
const CONCRETE: Paint = { colour: colour("#c6b79d"), layer: "worn", worn: 0.2 };
const EDGE: Paint = { colour: colour("#d5cbb8"), layer: "render" };
const LAMP: Paint = { colour: colour("#eef0ee"), layer: "metal" };

/** The upper edges of its walls, in metres above the sea, from the panorama. */
const TOP = { hall: 555, south: 555.8 };
const FOOT = 1.45;
/** Low posts in the colours of the flag stand at the kerb, so many metres before the wall. */
const KERB = 6.3;
const POSTS = [40, 42.6, 45.2, 48.4, 52];
/** Where the porch stands along the eastern wall, and one field between two joints of that wall. */
const PORCH = { from: 39.5, to: 44.5, deep: 4.8 };
const FIELD = 7.1;
const FIRST = 0.1;

export const taqeblit: Make = (ground, sites) => {
  const land = (x: number, z: number) => ground.at(x, z);
  const [hall = [], south = []] = sites["taqeblit-mosque"]!.map(({ shape }) => shape[0]!);
  const east = sideOfRing(hall, 1, TOP.hall, land);
  const street = land(...spot(east, (PORCH.from + PORCH.to) / 2, PORCH.deep));
  const up = (metres: number) => street + metres;
  const porch: Porch = {
    face: east,
    span: [PORCH.from, PORCH.to],
    deep: PORCH.deep,
    floor: up(0.5),
    land,
  };
  const walked = porchGround(porch);

  const walks = [
    pavement(east, [0, east.long + 1.6], 4.7, land),
    pavement(sideOfRing(south, 1, TOP.south, land), [0, 28], 4.4, land),
  ];

  const small = [34.9, 38].map((at): Hole => ({
    kind: "glazed",
    paint: GREEN,
    at,
    wide: 1.15,
    low: up(5.8),
    high: up(6.85),
    deep: 0.12,
  }));
  // Each pair lies in a white panel.
  const pairs = [61, 67.6];
  const pierced = pairs.flatMap((at) =>
    [-0.66, 0.66].map((way): Hole => ({
      kind: "lattice",
      paint: PALE_BLUE,
      at: at + way,
      wide: 1.02,
      low: up(2.8),
      high: up(5.05),
      deep: 0.18,
    })),
  );
  const high = [11.6, 20.2, 28.5].flatMap((at) =>
    [-0.62, 0.62].map((way): Hole => ({
      kind: "glazed",
      paint: FRAME,
      at: at + way,
      wide: 1,
      low: 552.2,
      high: 553.75,
      deep: 0.16,
    })),
  );
  const low: Hole = {
    kind: "glazed",
    paint: FRAME,
    at: 29.2,
    wide: 0.95,
    low: 548.4,
    high: 550,
    deep: 0.16,
  };

  return {
    draw(to, detail) {
      const foot = { high: FOOT, paint: BROWN };
      const walls = { wall: OCHRE, roof: ROOF, foot, inner: WHITE };
      mass(
        to,
        land,
        { ...walls, ring: hall, floor: TOP.hall - 0.5, top: TOP.hall, skip: [1] },
        detail,
      );
      const bands = [
        { to: (s: number) => east.foot(s) + FOOT, paint: BROWN },
        { to: TOP.hall, paint: OCHRE },
      ];
      front(to, east, bands, [...small, ...pierced], detail);
      for (const at of pairs) frame(to, east, at, [up(2.6), up(5.25)], detail);
      mass(
        to,
        land,
        {
          ...walls,
          ring: south,
          floor: TOP.south - 0.6,
          top: TOP.south,
          holes: { 1: [...high, low] },
        },
        detail,
      );
      joints(to, east, up(7.3), detail);
      for (const [ring, top] of [
        [hall, TOP.hall],
        [south, TOP.south],
      ] as const)
        coping(to, ring, top, land, detail);
      drawPorch(to, porch, detail);
      if (detail < 2) for (const walk of walks) walk.draw(to, CONCRETE, EDGE);
      if (detail < 2) lamps(to, [hall, south], land);
      if (detail < 2) for (const at of POSTS) post(to, spot(east, at, KERB), land);
    },
    barriers: [
      { ring: hall, low: street - 6, high: TOP.hall },
      { ring: south, low: street - 6, high: TOP.south },
      ...walked.barriers,
    ],
    floors: [...walked.floors, ...walks.flatMap(({ floors }) => floors)],
    marks: [
      { at: sideOfRing(hall, 3, TOP.hall, land).at(20, up(4), 0.1), about: 0 },
      { at: [centreOf(hall)[0], TOP.hall + 1.2, centreOf(hall)[1]], about: 1 },
    ],
    views: [
      { eye: east.at(12, land(...spot(east, 12, 8.5)) + 1.9, 8.5), to: beforePorch(porch, 0, 2.5) },
      { eye: [212, street + 14, 98], to: [centreOf(hall)[0], TOP.hall - 3, 168] },
    ],
  };
};

/** A white panel around two pierced windows. */
function frame(to: Builder, face: Face, at: number, [y0, y1]: [number, number], detail: Detail) {
  if (detail === 2) return panel(to, face, [at - 1.35, at + 1.35], [y0, y1], 0.02, WHITE);
  for (const [s0, s1, a, b] of [
    [at - 1.35, at - 1.17, y0, y1],
    [at - 0.15, at + 0.15, y0, y1],
    [at + 1.17, at + 1.35, y0, y1],
    [at - 1.17, at - 0.15, y0, y0 + 0.2],
    [at + 0.15, at + 1.17, y0, y0 + 0.2],
    [at - 1.17, at - 0.15, y1 - 0.2, y1],
    [at + 0.15, at + 1.17, y1 - 0.2, y1],
  ] as const)
    panel(to, face, [s0, s1], [a, b], 0.02, WHITE);
}

/** The joints of the wall: an upright one between two fields, and a level one in the northern half. */
function joints(to: Builder, face: Face, y: number, detail: Detail) {
  if (detail === 2) return;
  for (let s = FIRST; s < face.long; s += FIELD) {
    if (s > PORCH.from && s < PORCH.to) continue;
    const [low, high] = [face.foot(s) + FOOT + 0.1, face.top - 0.2];
    panel(to, face, [s - 0.025, s + 0.025], [low, high], 0.008, JOINT);
  }
  panel(to, face, [0, 35.5], [y - 0.02, y + 0.02], 0.01, JOINT);
}

/** The edge of the roof stands out a little. */
function coping(
  to: Builder,
  ring: Point[],
  top: number,
  land: (x: number, z: number) => number,
  detail: Detail,
) {
  if (detail === 2) return;
  ring.forEach((_, i) => {
    const face = sideOfRing(ring, i, top, land);
    block(to, face, [-0.06, face.long + 0.06], [top - 0.16, top + 0.02], [0, 0.07], OCHRE);
  });
}

/** A round post of concrete: red below, then white, and green on top. */
function post(to: Builder, at: Point, land: (x: number, z: number) => number) {
  const y = land(...at);
  const part = (low: number, high: number, paint: Paint) =>
    turnedBody(
      to,
      at,
      [
        [0.28, y + low],
        [0.28, y + high],
      ],
      9,
      paint,
    );
  part(-0.2, 0.2, RED);
  part(0.2, 0.42, WHITE);
  part(0.42, 0.56, FLAG_GREEN);
  to.level(circle(at, 0.28, 9), y + 0.56, FLAG_GREEN);
}

/** White lamps on the edges of the roof, with their arms over the street. */
function lamps(to: Builder, rings: Point[][], land: (x: number, z: number) => number) {
  rings.forEach((ring, i) => {
    const top = i ? TOP.south : TOP.hall;
    for (const side of i ? [1, 3] : [1, 3, 4]) {
      const face = sideOfRing(ring, side, top, land);
      const count = Math.floor((face.long - 1) / FIELD);
      for (let k = 0; k <= count; k++) {
        const s = (face.long - count * FIELD) / 2 + k * FIELD;
        const at = (y: number, out: number): Place => face.at(s, top + y, out);
        bar(to, at(-0.4, -0.35), at(1.15, -0.35), 0.06, LAMP);
        bar(to, at(1.12, -0.4), at(1.75, 0.75), 0.13, LAMP);
      }
    }
  });
}
