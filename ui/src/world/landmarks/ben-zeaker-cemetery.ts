// The Ben Zeaker cemetery on the slope west of the ksar: fields of small upright stones, a path between low walls, and a
// flat terrace for prayers.
//
// Path, terrace and fields were measured on the aerial view, walls and colours follow photographs. The stones lie by rule:
// none of them stands for a real grave.

import { chanceOf } from "../../core/chance.ts";
import { inside, type Point } from "../../core/shapes.ts";
import { cloth, floorsOf } from "../shapes/building.ts";
import { colour, lighter, type Paint, type Place } from "../shapes/builder.ts";
import { finer, lowWall, piecesOf, upright } from "../shapes/stones.ts";
import { basin, basinBarriers } from "./ben-zeaker-basin.ts";
import type { Make } from "./landmark.ts";

const STONE: Paint = { colour: colour("#b48c69"), layer: "rock" };
const YELLOW: Paint = { colour: colour("#e2cb9a"), layer: "render", worn: 0.3 };
const WHITE: Paint = { colour: colour("#e9e3d8"), layer: "render", worn: 0.15 };
const FLOOR: Paint = { colour: colour("#c7ab88"), layer: "sand" };
const PATH: Paint = { colour: colour("#cbb190"), layer: "soil" };

/** Where the stones stand close together. */
const FIELDS: Point[][] = [
  [
    [-226, -155],
    [-203, -186],
    [-170, -187],
    [-150, -166],
    [-131, -143],
    [-126, -121],
    [-180, -120],
    [-222, -121],
    [-243, -132],
    [-238, -147],
  ],
  [
    [-221, -113],
    [-180, -111],
    [-141, -111],
    [-132, -104],
    [-156, -72],
    [-172, -44],
    [-185, -8],
    [-204, -6],
    [-221, -30],
    [-234, -68],
    [-242, -94],
  ],
];
/** The path from the platform down to the ksar. Its first part runs between walls. */
const WALLED: Point[] = [
  [-266, -91],
  [-257, -94],
  [-248, -99],
  [-239, -104.5],
  [-232, -110.5],
  [-226, -116.5],
];
const OPEN: Point[] = [
  [-226, -116.5],
  [-210, -116.8],
  [-190, -115.2],
  [-170, -115],
  [-150, -115.6],
  [-131, -116.4],
];
const WALL = { high: 0.8, thick: 0.3 };

export const benZeaker: Make = (ground, sites) => {
  const terrace = sites["ben-zeaker-cemetery"]![1]!.shape[0]!;
  const pool = sites["ben-zeaker-cemetery"]![2]!.shape[0]!;
  const land = (x: number, z: number) => ground.at(x, z);
  // The walls beside the path open towards the platform where it begins.
  const left = shifted(WALLED, 1.7);
  const right = shifted(WALLED, -1.7);
  left.unshift([left[0]![0] - 3.4, left[0]![1] + 4.6], [left[0]![0] - 1.2, left[0]![1] + 1.6]);
  right.unshift([right[0]![0] - 5, right[0]![1] - 1.4]);
  const sides = [left, right].map((line) => finer(line, 3.5));

  // The terrace has one height at each of its corners, a little above the ground.
  const heights = terrace.map((p) => land(...p) + 0.25);
  const floorAt = plane(terrace, heights);
  const lift = Math.max(
    0,
    ...finer(terrace, 2, true).map((p) => land(...p) + 0.12 - floorAt(...p)),
  );
  const floor = (x: number, z: number) => floorAt(x, z) + lift;
  const short = shorterSides(terrace);
  const upper = short.toSorted((a, b) => land(...b[0]) - land(...a[0]))[0]!;

  const chance = chanceOf(1690);
  const stones: { at: Point; high: number; wide: number; turn: number; lean: number }[] = [];
  for (const field of FIELDS) {
    const [xs, zs] = [field.map((p) => p[0]), field.map((p) => p[1])];
    for (let x = Math.min(...xs); x < Math.max(...xs); x += 1.36)
      for (let z = Math.min(...zs); z < Math.max(...zs); z += 1.62) {
        const [a, b, c, d, e] = [chance(), chance(), chance(), chance(), chance()];
        const at: Point = [x + (a - 0.5) * 1.1, z + (b - 0.5) * 1.2];
        if (c < 0.12 || !inside(at, field)) continue;
        stones.push({
          at,
          high: 0.22 + d * d * 0.38,
          wide: 0.2 + e * 0.2,
          turn: 1.2 + (a - 0.5) * 1.2,
          lean: (b - 0.5) * 0.5,
        });
      }
  }

  const rows = (line: Point[], half: number): Place[][] =>
    [half, -half].map((by) => shifted(line, by).map(([x, z]): Place => [x, land(x, z) + 0.09, z]));
  const field: Place[][] = [
    [terrace[3]!, terrace[2]!],
    [terrace[0]!, terrace[1]!],
  ].map((row) => row.map(([x, z]): Place => [x, floor(x, z), z]));

  return {
    draw(to, detail) {
      basin(to, pool, land, detail);
      for (const [i, { at, high, wide, turn, lean }] of stones.entries()) {
        if (detail === 2 || (detail === 1 && i % 3)) continue;
        const paint = { ...STONE, colour: lighter(STONE.colour, 0.86 + ((i * 13) % 7) * 0.05) };
        const size = { high, wide, thick: wide * 0.5 };
        upright(to, [at[0], land(...at), at[1]], size, turn, lean, paint, 3);
      }
      for (const side of sides) {
        const line = detail === 2 ? side.filter((_, i) => i % 3 === 0) : side;
        const low = (x: number, z: number) => land(x, z) - 0.4;
        const high = (x: number, z: number) => land(x, z) + WALL.high;
        lowWall(to, { line, low, high, thick: WALL.thick }, YELLOW);
        // The upper edge is a little wider, and white.
        if (detail < 2)
          lowWall(
            to,
            {
              line,
              low: (x, z) => high(x, z) - 0.02,
              high: (x, z) => high(x, z) + 0.12,
              thick: WALL.thick + 0.1,
            },
            WHITE,
          );
      }
      if (detail < 2) {
        cloth(to, rows(finer(WALLED, 3), 1.45), PATH);
        cloth(to, rows(finer(OPEN, 3), 0.9), PATH);
      }
      cloth(to, field, FLOOR);
      const edge = detail === 2 ? terrace : finer(terrace, 4, true);
      lowWall(
        to,
        {
          line: edge,
          low: (x, z) => Math.min(land(x, z), floor(x, z)) - 0.4,
          high: (x, z) => floor(x, z) + 0.62,
          thick: 0.32,
          closed: true,
          cap: WHITE,
        },
        YELLOW,
      );
      // A narrow part is walled off at its upper end.
      const [a, b] = upper;
      const other = short.find((side) => side !== upper)!;
      const way = (from: Point, until: Point): Point => {
        const long = Math.hypot(until[0] - from[0], until[1] - from[1]);
        return [
          from[0] + ((until[0] - from[0]) * 5.5) / long,
          from[1] + ((until[1] - from[1]) * 5.5) / long,
        ];
      };
      lowWall(
        to,
        {
          line: [way(a, other[1]), way(b, other[0])],
          low: (x, z) => floor(x, z) - 0.2,
          high: (x, z) => floor(x, z) + 0.95,
          thick: 0.3,
          cap: WHITE,
        },
        YELLOW,
      );
    },
    barriers: [
      ...basinBarriers(pool, land),
      ...sides.flatMap((line) =>
        piecesOf(line, WALL.thick).map((ring) => ({
          ring,
          low: land(...ring[0]!) - 1,
          high: land(...ring[0]!) + WALL.high,
        })),
      ),
      ...piecesOf(terrace, 0.32, true).map((ring) => ({
        ring,
        low: land(...ring[0]!) - 2,
        high: floor(...ring[0]!) + 0.62,
      })),
      // Nobody walks over the graves.
      ...FIELDS.map((ring) => ({ ring, low: 500, high: 545 })),
    ],
    floors: floorsOf(field),
    marks: [{ at: [-262, land(-262, -92) + 1.9, -92], about: 1 }],
    views: [
      {
        eye: [-262, land(-262, -92) + 3.2, -92],
        to: [-190, land(-190, -118) + 2, -118],
      },
    ],
  };
};

/** The line moved sideways, to its right when `by` is positive. */
function shifted(line: Point[], by: number): Point[] {
  return line.map(([x, z], i) => {
    const [a, b] = [line[Math.max(0, i - 1)]!, line[Math.min(line.length - 1, i + 1)]!];
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    return [x - ((b[1] - a[1]) / long) * by, z + ((b[0] - a[0]) / long) * by];
  });
}

/** The slope that fits best through the heights of four corners. */
function plane(ring: Point[], heights: number[]) {
  const [mx, mz] = [0, 1].map((k) => ring.reduce((sum, p) => sum + p[k as 0 | 1] / 4, 0)) as Point;
  const my = heights.reduce((sum, y) => sum + y / 4, 0);
  const [a, b] = [ring[0]!, ring[1]!];
  const d = ring[3]!;
  // Along two directions that stand square to each other the slopes can be taken one by one.
  const along: Point = [b[0] - a[0], b[1] - a[1]];
  const across: Point = [d[0] - a[0], d[1] - a[1]];
  const long = along[0] ** 2 + along[1] ** 2;
  const wide = across[0] ** 2 + across[1] ** 2;
  const s = (heights[1]! - heights[0]! + heights[2]! - heights[3]!) / 2 / long;
  const t = (heights[3]! - heights[0]! + heights[2]! - heights[1]!) / 2 / wide;
  return (x: number, z: number) =>
    my +
    ((x - mx) * along[0] + (z - mz) * along[1]) * s +
    ((x - mx) * across[0] + (z - mz) * across[1]) * t;
}

const shorterSides = (ring: Point[]): [Point, Point][] =>
  ring
    .map((a, i): [Point, Point] => [a, ring[(i + 1) % 4]!])
    .toSorted((p, q) => distanceOf(p) - distanceOf(q))
    .slice(0, 2);
const distanceOf = ([a, b]: [Point, Point]) => Math.hypot(b[0] - a[0], b[1] - a[1]);
