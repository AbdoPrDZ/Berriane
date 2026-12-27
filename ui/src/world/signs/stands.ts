// Boards that stand on posts of their own: the direction boards of the main road, and those of this project.

import type { Ground } from "../../core/ground.ts";
import type { Point } from "../../core/shapes.ts";
import type { Barrier } from "../../core/walls.ts";
import type { Landmark } from "../../data/schemas.ts";
import { Builder, colour, type Paint, type Place, type Solid } from "../shapes/builder.ts";
import { WHOLE, type Board, type Page } from "./board.ts";

interface Plate {
  page: Page;
  /** Metres to the right of the middle for somebody who reads it, and above the foot. */
  left: number;
  right: number;
  low: number;
  high: number;
  outline?: Point[];
}

interface Stand {
  at: Point;
  /** The direction it looks, from north towards east. */
  turn: number;
  /** Metres that its foot lies above the ground. */
  up?: number;
  /** How far the posts stand from the middle, how thick they are, and how high. */
  posts: { off: number; thick: number; high: number; paint: Paint };
  plates: Plate[];
  back: Paint;
}

const metal = (hex: string): Paint => ({ colour: colour(hex), layer: "metal", worn: 0.2 });
const THICK = 0.03;

/** An arrow with its point at the left. `tip` is the share of its width that the point takes. */
const arrow = (tip: number): Point[] => [
  [tip, 0],
  [1, 0],
  [1, 1],
  [tip, 1],
  [0, 0.5],
];
const mirrored = (outline: Point[]) => outline.map(([x, y]): Point => [1 - x, y]).toReversed();

/**
 * The direction boards on the traffic island before the daïra. Text, colours and sizes are from the photograph of 2016. They were
 * measured with its camera. The photograph shows a longer island, so their place is right within about 6 m.
 */
const DIRECTIONS: Stand = {
  at: [-97, 489],
  turn: (294 * Math.PI) / 180,
  up: 0.14,
  posts: { off: 0.47, thick: 0.1, high: 2.6, paint: metal("#c9cbc9") },
  plates: [
    {
      page: { kind: "way", to: "left", arabic: "زلفــانة", latin: "ZELFANA", km: 110 },
      left: -1.13,
      right: 0.74,
      low: 2.09,
      high: 2.74,
      outline: arrow(0.23),
    },
    {
      page: { kind: "way", to: "left", arabic: "القــرارة", latin: "GUERRARA", km: 73 },
      left: -1.19,
      right: 0.75,
      low: 1.5,
      high: 2.06,
      outline: arrow(0.22),
    },
    { page: { kind: "road", text: "RN 01" }, left: -0.24, right: 0.17, low: 1.21, high: 1.4 },
    {
      page: { kind: "way", to: "right", arabic: "غــردايـة", latin: "GHARDAIA", km: 43 },
      left: -0.71,
      right: 1.16,
      low: 0.55,
      high: 1.19,
      outline: mirrored(arrow(0.23)),
    },
  ],
  back: metal("#9b9d9b"),
};

/** A board of this project. Its colours are those of the page, so nobody takes it for one that stands in Berriane. */
const ownStand = (
  { name }: Landmark,
  { at, turn, says }: NonNullable<Landmark["sign"]>,
): Stand => ({
  at: [at[0], at[2]],
  turn,
  posts: { off: 0.62, thick: 0.07, high: 2.05, paint: metal("#4a3626") },
  plates: [{ page: { kind: "own", name, says }, left: -0.8, right: 0.8, low: 1, high: 2 }],
  back: metal("#5a4330"),
});

export const standsOf = (landmarks: readonly Landmark[]): Stand[] => [
  DIRECTIONS,
  ...landmarks.flatMap((one) => (one.sign ? [ownStand(one, one.sign)] : [])),
];

/** Turns the measures of a stand into places: metres to the right, height above the sea, metres to the front. */
function frameOf({ at: [x, z], turn, up = 0 }: Stand, ground: Ground) {
  const foot = ground.at(x, z) + up;
  const [s, c] = [Math.sin(turn), Math.cos(turn)];
  return {
    foot,
    spot: (right: number, y: number, out: number): Place => [
      x - c * right + s * out,
      foot + y,
      z - s * right - c * out,
    ],
  };
}

/** Posts and plates, and the boards on them. */
export function drawStands(stands: readonly Stand[], ground: Ground) {
  const to = new Builder();
  const boards: Board[] = [];
  for (const stand of stands) {
    const { spot } = frameOf(stand, ground);
    const { posts, plates, back } = stand;
    for (const side of [-1, 1]) {
      const [a, b] = [side * posts.off - posts.thick / 2, side * posts.off + posts.thick / 2];
      const outline: Point[] = [
        [a, -0.3],
        [b, -0.3],
        [b, posts.high],
        [a, posts.high],
      ];
      prism(to, outline, [-THICK - posts.thick, -THICK], spot, posts.paint, true);
    }
    for (const { page, left, right, low, high, outline } of plates) {
      const [wide, tall] = [right - left, high - low];
      const ring = (outline ?? WHOLE).map(([x, y]): Point => [left + x * wide, low + y * tall]);
      prism(to, ring, [-THICK, 0], spot, back, false);
      boards.push({
        page,
        corners: [spot(left, low, 0.002), spot(right, low, 0.002), spot(left, high, 0.002)],
        outline,
      });
    }
  }
  return { shape: to.finish() satisfies Solid, boards };
}

/** A body with the same outline before and behind. The outline has no hollows and runs against the clock. */
function prism(
  to: Builder,
  outline: Point[],
  [behind, front]: [number, number],
  spot: (right: number, y: number, out: number) => Place,
  paint: Paint,
  withFront: boolean,
) {
  const way = (out: number) => {
    const [a, b] = [spot(0, 0, 0), spot(0, 0, out)];
    return [b[0] - a[0], b[1] - a[1], b[2] - a[2]] as Place;
  };
  const cap = (out: number, turned: boolean) => {
    const first = to.corners;
    for (const [x, y] of outline) to.corner(spot(x, y, out), way(turned ? -1 : 1), paint, x, y, 2);
    for (let i = 1; i + 1 < outline.length; i++)
      if (turned) to.triangle(first, first + i + 1, first + i);
      else to.triangle(first, first + i, first + i + 1);
  };
  cap(behind, true);
  if (withFront) cap(front, false);
  outline.forEach(([x, y], i) => {
    const [u, v] = outline[(i + 1) % outline.length]!;
    to.quad([spot(x, y, behind), spot(u, v, behind), spot(u, v, front), spot(x, y, front)], paint);
  });
}

/** Nobody walks through the posts. */
export const standBarriers = (stands: readonly Stand[], ground: Ground): Barrier[] =>
  stands.flatMap((stand) => {
    const { foot, spot } = frameOf(stand, ground);
    const { off, high } = stand.posts;
    const ring = (
      [
        [-off - 0.06, 0.02],
        [off + 0.06, 0.02],
        [off + 0.06, -0.14],
        [-off - 0.06, -0.14],
      ] as const
    ).map(([right, out]): Point => {
      const [x, , z] = spot(right, 0, out);
      return [x, z];
    });
    return [{ ring, low: foot - 0.5, high: foot + high }];
  });
