// The minaret of the Kaf Hamouda mosque: taller and slimmer than the old one, with sharp edges and a small opening on
// every level. Its height and widths come from the panorama of 2018 and from a film taken in the street.

import type { Point } from "../../core/shapes.ts";
import { colour, type Builder, type Paint } from "../shapes/builder.ts";
import { fill, reveal, shapeOf, type Detail, type Opening } from "../shapes/masonry.ts";
import {
  capOf,
  crownInside,
  crownLine,
  shaft,
  sideOf,
  widthAt,
  type Crown,
  type Profile,
  type Tower,
} from "../shapes/tower.ts";

export const TALL = 34;
/** Metres above the ground and the width of a side there. */
const WIDTHS = [
  [0, 5.8],
  [9.7, 4.65],
  [13.6, 4.2],
  [22.6, 3.15],
  [32, 1.85],
] as const;
const HORNS = 1.4;
/** Middle of the arched opening on every side, below the tips. */
const OPENINGS = 3;
/** One small opening on every level, left and right in turns. */
const LEVELS = [27.7, 24.3, 20.9, 17.5, 14.1, 10.7];

const RENDER: Paint = { colour: colour("#e0b878"), layer: "render", worn: 0.12 };
const DARK: Paint = { colour: colour("#2a2119"), layer: "render" };

export function profileOf(foot: number): Profile {
  const [[y0, w0], [y1, w1]] = [WIDTHS[3], WIDTHS[4]];
  const tip = w1 + ((w1 - w0) / (y1 - y0)) * (TALL - y1);
  return [
    [foot - 1, 2.96],
    ...WIDTHS.map(([y, wide]): [number, number] => [foot + y, wide / 2]),
    [foot + TALL, tip / 2],
  ];
}

export function towerAt(at: Point, turn: number, foot: number): { tower: Tower; crown: Crown } {
  const tips = foot + TALL;
  const dip = tips - HORNS;
  const horn = (y: number) => 0.44 - (0.14 * Math.max(0, y - dip)) / HORNS;
  return {
    crown: { dip, tips, horn },
    tower: { at, turn, profile: profileOf(foot), soft: () => 0.045, foot, top: tips },
  };
}

export function minaret(to: Builder, at: Point, turn: number, foot: number, detail: Detail) {
  const { tower, crown } = towerAt(at, turn, foot);
  const line = crownLine(tower, crown, detail);
  const holes = [0, 1, 2, 3].map((side): Opening[] => {
    if (detail === 2) return [];
    const arched: Opening = {
      at: 0,
      wide: 0.52,
      low: crown.tips - OPENINGS - 0.36,
      high: crown.tips - OPENINGS + 0.36,
      arch: 0.26,
      deep: 0.3,
    };
    const small = LEVELS.map((y, i): Opening => {
      const way = (i + side) % 2 ? 1 : -1;
      const s = way * widthAt(tower.profile, foot + y) * 0.42;
      return { at: s, wide: 0.34, low: foot + y - 0.2, high: foot + y + 0.2, deep: 0.3 };
    });
    return [arched, ...small];
  });
  const rings = holes.map((all) => all.map((one) => shapeOf(one, detail)));
  shaft(to, tower, [foot - 1, capOf(crown)], RENDER, detail, { holes: rings, crown: line });
  crownInside(to, tower, crown, line, RENDER, detail);
  rings.forEach((all, side) => {
    const face = sideOf(tower, side);
    for (const ring of all) {
      reveal(to, face, ring, 0.3, RENDER);
      fill(to, face, ring, DARK, { out: -0.3 });
    }
  });
}
