// The shrine of Lalla Sahla at the crossing of Boudouaya: a small open cube with a cream dome, and a low wall around it.
//
// Its size follows from the people in the photograph with the painted wall. This is the state of that photograph; another
// one shows an iron fence, and nobody knows which of them is newer.

import type { Point } from "../../core/shapes.ts";
import type { Builder } from "../shapes/builder.ts";
import { colour, type Paint } from "../shapes/builder.ts";
import {
  block,
  field,
  fill,
  otherWay,
  straight,
  turnedBody,
  type Detail,
  type Face,
} from "../shapes/masonry.ts";
import { cornersOfSquare, pavilion, softDome, type Square } from "../shapes/shrine.ts";
import { piecesOf } from "../shapes/stones.ts";
import type { Make } from "./landmark.ts";

const TURQUOISE: Paint = { colour: colour("#46a98c"), layer: "render", worn: 0.25 };
const CREAM: Paint = { colour: colour("#f1e5c9"), layer: "render", worn: 0.25 };
const RED: Paint = { colour: colour("#99505a"), layer: "render", worn: 0.3 };
const BLACK: Paint = { colour: colour("#2a2624"), layer: "render" };
const GREEN: Paint = { colour: colour("#5c8a68"), layer: "render", worn: 0.3 };
const BLOCKS: Paint = { colour: colour("#8d7a69"), layer: "worn" };
const FLOOR: Paint = { colour: colour("#b9a48c"), layer: "worn", worn: 0.3 };
const INNER: Paint = { colour: colour("#cdbda6"), layer: "render", worn: 0.5 };
const IRON: Paint = { colour: colour("#a8433f"), layer: "metal" };

const SIDE = 2.4;
const WALL = { high: 0.78, thick: 0.34 };
/** The width of the dome from its foot to its tip, as a share, and its height. */
const DOME: [number, number][] = [
  [0.8, 0],
  [0.77, 0.12],
  [0.68, 0.36],
  [0.55, 0.65],
  [0.4, 0.94],
  [0.24, 1.17],
  [0.11, 1.31],
  [0.0, 1.36],
];

export const lallaSahla: Make = (ground, sites) => {
  const yard = sites["lalla-sahla"]![0]!.shape[0]!;
  const middle: Point = [-2.2, 275.2];
  const foot = Math.max(...yard.map((p) => ground.at(...p)), ground.at(...middle)) + 0.1;
  // The site runs clockwise on the map; the wall stands on its edge.
  const line = yard.toSorted((a, b) => angleOf(a, yard) - angleOf(b, yard));
  const turn = Math.atan2(line[1]![1] - line[0]![1], line[1]![0] - line[0]![0]);
  const square: Square = { at: middle, half: SIDE / 2, turn };
  const top = foot + WALL.high;
  const shrineTop = foot + 2.15;

  return {
    draw(to, detail) {
      to.level(line, foot, FLOOR);
      line.forEach((a, i) => {
        const b = line[(i + 1) % 4]!;
        const face = straight(a, b, top, (x, z) => ground.at(x, z));
        painted(to, face, top, detail);
        const back = otherWay(face, WALL.thick, () => foot);
        fill(to, back, field(WALL.thick, back.long - WALL.thick, foot - 0.02, top), INNER);
        block(to, face, [0, face.long], [top, top + 0.05], [-WALL.thick, 0.03], TURQUOISE);
      });

      pavilion(
        to,
        {
          square,
          foot,
          wall: shrineTop - foot,
          arch: { wide: 1.12, high: 1.72, rise: 0.66 },
          thick: 0.5,
          horns: { high: 0, wide: 0.3 },
        },
        TURQUOISE,
        detail,
      );
      softDome(
        to,
        square,
        DOME.map(([share, y]) => [share, shrineTop - 0.02 + y]),
        detail === 0 ? 28 : detail === 1 ? 16 : 8,
        CREAM,
      );
      for (const at of cornersOfSquare(square, SIDE / 2 - 0.17)) finial(to, at, shrineTop, detail);
      if (detail < 2) emblem(to, square, shrineTop + 1.34);
    },
    barriers: [
      ...piecesOf(line, WALL.thick * 2, true).map((ring) => ({ ring, low: foot - 2, high: top })),
      ...cornersOfSquare(square, SIDE / 2 - 0.32).map((at) => ({
        ring: cornersOfSquare({ at, half: 0.32, turn }),
        low: foot - 1,
        high: shrineTop,
      })),
    ],
    marks: [{ at: [line[0]![0], top + 0.4, line[0]![1]], about: 0 }],
    views: [
      {
        eye: [middle[0] + 6.2, foot + 1.7, middle[1] + 6.8],
        to: [middle[0], foot + 1.5, middle[1]],
      },
    ],
  };
};

/** Clockwise on the map from the north-western corner. */
function angleOf([x, z]: Point, ring: Point[]) {
  const [mx, mz] = [0, 1].map((k) => ring.reduce((sum, p) => sum + p[k as 0 | 1] / ring.length, 0));
  const angle = Math.atan2(z - mz!, x - mx!) + (3 * Math.PI) / 4 + 0.4;
  return (angle + 2 * Math.PI) % (2 * Math.PI);
}

/** The outside of the wall: a band in green and red, two rows of outlined blocks, and an edge in red and black. */
function painted(to: Builder, face: Face, top: number, detail: Detail) {
  const [low, high] = [top - WALL.high + 0.24, top - 0.09];
  fill(to, face, field(0, face.long, face.foot(0) - 0.6, high), BLACK, { out: -0.01 });
  const stripes = (from: number, until: number, paints: Paint[], each: number) => {
    const count = Math.max(2, Math.round(face.long / each));
    for (let i = 0; i < count; i++) {
      const [s0, s1] = [(face.long * i) / count, (face.long * (i + 1)) / count];
      fill(to, face, field(s0, s1, from, until), paints[i % paints.length]!);
    }
  };
  stripes(Math.min(face.foot(0), face.foot(face.long)) - 0.4, low, [GREEN, RED], 1);
  stripes(high, top, [RED, BLACK], 0.95);
  if (detail === 2) return void fill(to, face, field(0, face.long, low, high), BLOCKS);
  const rows = 2;
  const tall = (high - low) / rows;
  const across = Math.round(face.long / 0.33);
  for (let r = 0; r < rows; r++)
    for (let i = 0; i <= across; i++) {
      const shift = r % 2 ? 0.5 : 0;
      const s0 = Math.max(0, ((i - shift) * face.long) / across + 0.018);
      const s1 = Math.min(face.long, ((i + 1 - shift) * face.long) / across - 0.018);
      if (s1 - s0 < 0.04) continue;
      fill(to, face, field(s0, s1, low + tall * r + 0.018, low + tall * (r + 1) - 0.018), BLOCKS);
    }
}

/** A turned post, as on a banister. */
function finial(to: Builder, at: Point, y: number, detail: Detail) {
  const line: [number, number][] =
    detail === 2
      ? [
          [0.09, y],
          [0.09, y + 0.7],
          [0, y + 0.86],
        ]
      : [
          [0.075, y],
          [0.06, y + 0.12],
          [0.105, y + 0.27],
          [0.055, y + 0.42],
          [0.075, y + 0.47],
          [0.075, y + 0.52],
          [0.13, y + 0.56],
          [0.13, y + 0.66],
          [0.08, y + 0.71],
          [0.1, y + 0.77],
          [0, y + 0.88],
        ];
  turnedBody(to, at, line, detail ? 6 : 10, TURQUOISE);
}

/** The red crescent with a star in it, as cut from sheet metal. */
function emblem(to: Builder, { at, turn }: Square, y: number) {
  const [x, z] = at;
  const way = turn + Math.PI / 4;
  const [cx, cz] = [Math.cos(way), Math.sin(way)];
  const face = straight([x - cx, z - cz], [x + cx, z + cz], y + 1, () => y);
  const centre = y + 0.3;
  // Its opening looks up, so the two tips stand beside the star.
  const arc = (radius: number, shift: number, from: number, until: number): Point[] =>
    Array.from({ length: 11 }, (_, i) => {
      const t = from + ((until - from) * i) / 10;
      return [1 + Math.cos(t) * radius, centre + shift + Math.sin(t) * radius];
    });
  const crescent = [
    ...arc(0.24, 0, -Math.PI * 1.25, Math.PI * 0.25),
    ...arc(0.19, 0.055, Math.PI * 0.21, -Math.PI * 1.21),
  ];
  const star = Array.from({ length: 10 }, (_, i): Point => {
    const t = Math.PI / 2 + (Math.PI * i) / 5;
    const far = i % 2 ? 0.055 : 0.14;
    return [1 + Math.cos(t) * far, centre + 0.05 + Math.sin(t) * far];
  });
  for (const shape of [crescent, star]) {
    fill(to, face, shape, IRON, { out: 0.012 });
    fill(
      to,
      otherWay(face, 0, () => y),
      shape.map(([s, up]): Point => [face.long - s, up]),
      IRON,
      {
        out: 0.012,
      },
    );
  }
  turnedBody(
    to,
    at,
    [
      [0.03, y - 0.02],
      [0.02, y + 0.1],
    ],
    5,
    IRON,
  );
}
