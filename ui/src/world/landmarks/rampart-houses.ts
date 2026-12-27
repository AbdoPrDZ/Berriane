// The rampart houses at the northern tip: high walls with few small openings, standing on boulders above the road.
//
// Widths come from the aerial view, heights and openings from the photograph of the official guide.

import { chanceOf } from "../../core/chance.ts";
import { inside, nearestOn, type Point } from "../../core/shapes.ts";
import { flatRoof } from "../shapes/building.ts";
import { colour, lighter, type Paint } from "../shapes/builder.ts";
import { fill, reveal, shapeOf, straight, type Face, type Opening } from "../shapes/masonry.ts";
import { boulder } from "../shapes/stones.ts";
import type { Make } from "./landmark.ts";

const RENDER: Paint = { colour: colour("#bf957a"), layer: "render", worn: 0.7 };
const BARE: Paint = { colour: colour("#a98468"), layer: "stone", worn: 0.5 };
const ROOF: Paint = { colour: colour("#b9a48a"), layer: "worn", worn: 0.3 };
const DARK: Paint = { colour: colour("#2a211b"), layer: "render" };
const ROCK: Paint = { colour: colour("#c2a184"), layer: "rock" };

/**
 * Openings of a side: metres from the corner between the two sides of the photograph, metres below the top, width and
 * height. The morning sun lies on the one towards the north-east, so the other one looks north.
 */
type Hole = [from: number, down: number, wide: number, high: number];
const NORTH: Hole[] = [
  [1.8, 2.1, 0.62, 0.62],
  [3.25, 2.25, 0.58, 0.58],
  [5.1, 2.45, 0.52, 0.55],
  [2.1, 5.15, 0.42, 0.5],
  [3.7, 5.3, 0.34, 0.4],
  [5.5, 5.4, 0.32, 0.5],
  [2.45, 7.5, 0.5, 0.42],
  [0.7, 0.75, 0.3, 0.14],
];
const NORTH_EAST: Hole[] = [
  [5, 5.35, 0.5, 0.82],
  [2.8, 5.4, 0.3, 0.5],
  [3.3, 1.75, 0.3, 0.3],
  [1.7, 1.1, 0.14, 0.2],
];

/** Where the render has come off: corners as metres from the start of a side and metres below the top. */
const PATCHES: { side: number; ring: Point[] }[] = [
  {
    side: 2,
    ring: [
      [6.2, 1.6],
      [4.9, 2.1],
      [4.4, 3.9],
      [5.3, 4.3],
      [6.2, 3.8],
    ],
  },
  {
    side: 2,
    ring: [
      [4.2, 11.5],
      [1.2, 11.5],
      [0.9, 9],
      [1.9, 7.8],
      [3, 8.4],
      [4, 9.2],
    ],
  },
  {
    side: 1,
    ring: [
      [5.6, 2.75],
      [2.9, 3.1],
      [3.1, 3.5],
      [5.7, 3.2],
    ],
  },
  {
    side: 0,
    ring: [
      [5.2, 0.9],
      [3.4, 1.6],
      [2.9, 3.4],
      [3.6, 6.6],
      [2.2, 9.4],
      [2.4, 11.5],
      [5.2, 11.5],
    ],
  },
];

export const rampartHouses: Make = (ground, sites) => {
  const [house, rocks] = sites["rampart-houses"]!.map(({ shape }) => shape[0]!) as [
    Point[],
    Point[],
  ];
  // From the corner beside the alley clockwise: north-west, north, north-east, and the sides behind.
  const west = house.toSorted((a, b) => a[0] - b[0]).slice(0, 2);
  const start = house.indexOf(west[0]![1] < west[1]![1] ? west[0]! : west[1]!);
  const ring = house.map((_, i) => house[(start + i) % house.length]!);
  const land = (x: number, z: number) => ground.at(x, z);
  const foot = land(...ring[0]!) + 1.5;
  const top = foot + 9.2;
  const face = (i: number): Face => straight(ring[i]!, ring[(i + 1) % ring.length]!, top, land);

  const chance = chanceOf(74);
  const blocks: { at: Point; size: [number, number, number]; turn: number }[] = [];
  const fromWall = (p: Point) =>
    Math.min(...[0, 1, 2].map((i) => nearestOn(p, ring[i]!, ring[(i + 1) % ring.length]!).far));
  for (let x = 21; x < 42; x += 1.25)
    for (let z = -310; z < -297; z += 1.2) {
      const [a, b, c, d, e] = [chance(), chance(), chance(), chance(), chance()];
      const p: Point = [x + (a - 0.5) * 0.9, z + (b - 0.5) * 0.9];
      if (!inside(p, rocks) || c < 0.1) continue;
      const far = fromWall(p);
      const wide = Math.min(2.7, 1.15 + d * 1.5);
      blocks.push({
        at: p,
        size: [
          wide,
          Math.max(0.35, (1.75 - far * 0.24) * (0.55 + e * 0.55)),
          wide * (0.6 + a * 0.4),
        ],
        turn: b * 6,
      });
    }

  const sides: [number, Hole[], boolean][] = [
    // The northern side ends at the corner its measures start from.
    [1, NORTH, true],
    [2, NORTH_EAST, false],
  ];

  return {
    draw(to, detail) {
      ring.forEach((_, i) => {
        const own = face(i);
        const [, holes = [], back = false] = sides.find(([side]) => side === i) ?? [];
        const openings = holes
          .filter(([, , wide]) => detail === 0 || (detail === 1 && wide > 0.25))
          .map(([from, down, wide, high]): Opening => ({
            at: back ? own.long - from : from,
            wide,
            low: top - down - high / 2,
            high: top - down + high / 2,
            deep: 0.35,
          }));
        const cut = openings.map((one) => shapeOf(one, detail));
        const low = (s: number) => own.foot(s) - 0.6;
        // The parapet goes down in steps towards the alley.
        const upper: Point[] =
          i === 0
            ? [
                [own.long, top - 0.38],
                [2.6, top - 0.42],
                [2.55, top - 0.75],
                [0, top - 0.8],
              ]
            : [
                [own.long, top],
                [0, top],
              ];
        fill(to, own, [[0, low(0)], [own.long, low(own.long)], ...upper], RENDER, { holes: cut });
        openings.forEach((one, k) => {
          reveal(to, own, cut[k]!, one.deep!, RENDER);
          fill(to, own, cut[k]!, DARK, { out: -one.deep! });
        });
      });
      const lower = ring.map((p): Point => p);
      flatRoof(to, lower, top - 0.85, top - 0.8, { wall: RENDER, floor: ROOF }, 0.3);
      // The parapet above the roof, seen from the other side.
      ring.forEach((a, i) => {
        if (i === 0) return;
        const b = ring[(i + 1) % ring.length]!;
        to.upright(b, a, top - 0.85, top, RENDER);
      });
      if (detail < 2)
        for (const { side, ring: patch } of PATCHES) {
          const own = face(side);
          fill(
            to,
            own,
            patch.map(([s, down]): Point => [s, top - down]),
            BARE,
            { out: 0.02 },
          );
        }
      blocks.forEach(({ at, size, turn }, i) => {
        if (detail === 2 && i % 2) return;
        const paint = { ...ROCK, colour: lighter(ROCK.colour, 0.9 + ((i * 7) % 5) * 0.05) };
        boulder(to, [at[0], land(...at) - 0.05, at[1]], size, turn, chanceOf(i + 1), paint, detail);
      });
    },
    barriers: [
      { ring, low: foot - 4, high: top },
      { ring: rocks, low: foot - 4, high: foot + 1 },
    ],
    marks: [{ at: face(1).at(3, foot + 3, 0.2), about: 0 }],
    views: [{ eye: [44, land(44, -311) + 1.7, -311], to: [34.5, foot + 4.4, -302.5] }],
  };
};
