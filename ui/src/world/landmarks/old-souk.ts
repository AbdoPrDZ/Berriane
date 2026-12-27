// The old market square with its arcades, the former town hall in the west and the passage in the east.
//
// Sizes were worked out from postcard 41 (view to the west): its camera follows from the corners of the square, the men
// in it give the scale. The state is that of the photographs of 2011. The house over the passage is known from old pictures;
// the aerial view shows that a roof still spans the street there. It stays plain.

import type { Barrier } from "../../core/walls.ts";
import { type Point } from "../../core/shapes.ts";
import {
  behind,
  coveredWay,
  flatRoof,
  imposts,
  otherSide,
  plainHouse,
  spot,
} from "../shapes/building.ts";
import { colour, type Paint } from "../shapes/builder.ts";
import { glazed, lantern, shutters, spout } from "../shapes/joinery.ts";
import {
  block,
  field,
  fill,
  panel,
  shapeOf,
  straight,
  wall,
  type Opening,
} from "../shapes/masonry.ts";
import type { Make } from "./landmark.ts";

const ROSE: Paint = { colour: colour("#c78f80"), layer: "render", worn: 0.45 };
const PEACH: Paint = { colour: colour("#dba389"), layer: "render", worn: 0.5 };
const CREAM: Paint = { colour: colour("#efe8d8"), layer: "render", worn: 0.25 };
const FLOOR: Paint = { colour: colour("#b5a28c"), layer: "worn", worn: 0.3 };
const ROOF: Paint = { colour: colour("#c9ad8c"), layer: "worn", worn: 0.3 };
const WOOD: Paint = { colour: colour("#5a4030"), layer: "wood" };
const BLUE: Paint = { colour: colour("#54707c"), layer: "metal" };
const GREEN: Paint = { colour: colour("#4f7362"), layer: "metal" };
const FRAME: Paint = { colour: colour("#d8d3c8"), layer: "wood" };
const DARK: Paint = { colour: colour("#241f1b"), layer: "render" };

const LONG = 44;
const WIDE = 12.4;
/** Pillars from the front of the arches, and depth of the covered way. */
const THICK = 0.5;
const DEEP = 2.6;
/** The corner in the south-west that stands out into the square. */
const CORNER = { long: 7.1, wide: 2.9, top: 5.5 };

/** Middles of the pillars, in metres from the west end. The western half was measured, the rest goes on in the same way. */
const NORTH = [
  0.25, 2.39, 4.09, 5.72, 7.43, 9.18, 11.2, 13.5, 16, 18.7, 21.2, 24.2, 27, 29.8, 32.6, 35.4, 38.2,
  41, 43.7,
];
const SOUTH = [8.04, 9.7, 11.8, 13.9, 16.1, 18.6, 21.2, 23.8, 26.4, 29, 31.6, 34.2, 36.8, 39.4, 42];

/** Arches between pillars. `high` is the height of their tips. */
const between = (
  pillars: number[],
  pillar: number,
  high: (at: number) => number,
  foot: (at: number) => number,
): Opening[] =>
  pillars.slice(1).map((end, i) => {
    const start = pillars[i]!;
    const at = (start + end) / 2;
    const wide = end - start - pillar;
    return {
      at,
      wide,
      low: foot(at) - 0.4,
      high: foot(at) + high(at),
      arch: wide * 0.62,
      deep: THICK,
      inner: CREAM,
    };
  });

export const oldSouk: Make = (ground, sites) => {
  // `u` runs from the west end to the east, `v` from the north side to the south.
  const [, , [x0, z0], [x1, z1]] = sites["old-souk"]![0]!.shape[0]! as [Point, Point, Point, Point];
  const [ux, uz] = [(x1 - x0) / LONG, (z1 - z0) / LONG];
  const p = (u: number, v: number): Point => [x0 + ux * u - uz * v, z0 + uz * u + ux * v];
  const foot = (x: number, z: number) => ground.at(x, z);
  const y0 = foot(...p(0, WIDE / 2));
  const line = (a: Point, b: Point, top: number) => straight(p(...a), p(...b), top, foot);

  // North side: lower houses in the west, a higher one in the east.
  const tops = [y0 + 6.3, y0 + 8.7] as const;
  const step = 26.98;
  const northern = line([LONG, 0], [0, 0], tops[0]);
  const fromWest = (u: number) => LONG - u;
  const northArches = between(
    NORTH,
    0.46,
    (u) => 3.15 + Math.min(1, u / 24) * 0.75,
    (u) => northern.foot(fromWest(u)),
  )
    .map((one) => ({ ...one, at: fromWest(one.at) }))
    .toReversed();
  const window = (at: number, low: number, wide = 0.55, high = 0.75): Opening => ({
    at,
    wide,
    low: y0 + low,
    high: y0 + low + high,
    deep: 0.22,
  });
  const northWindows = [
    window(fromWest(5), 4.7, 0.4, 0.5),
    window(fromWest(9.6), 4.6),
    window(fromWest(14.4), 4.7, 0.4, 0.6),
    window(fromWest(19.4), 4.6),
    window(fromWest(24.2), 4.7, 0.4, 0.6),
    window(fromWest(29.5), 5.6, 0.75, 1.1),
    window(fromWest(33.6), 5.7),
    window(fromWest(37.2), 5.6, 0.75, 1.1),
    window(fromWest(41), 5.8),
  ];

  const southern = line([CORNER.long, WIDE], [LONG, WIDE], y0 + 6.2);
  const southArches = between(
    SOUTH,
    0.46,
    (u) => (u < 16 ? 2.65 : 3.05),
    (u) => southern.foot(u - CORNER.long),
  ).map((one) => ({ ...one, at: one.at - CORNER.long }));
  // Beside the corner there is only a narrow opening with a straight top.
  southArches.unshift({
    at: 0.5,
    wide: 0.75,
    low: southern.foot(0.5) - 0.4,
    high: southern.foot(0.5) + 2.1,
    deep: THICK,
    inner: CREAM,
  });
  const slits = [10.6, 11.7, 13].map((u) => window(u - CORNER.long, 4.3, 0.16, 0.6));
  const southWindows = [...slits, window(17.4 - CORNER.long, 4.1, 0.6, 1.25)];

  const hallTop = y0 + 7.7;
  const front = line([0, 0], [0, WIDE - CORNER.wide], hallTop);
  const hallArches = [1.36, 3.76, 6.12, 8.32].map((at): Opening => ({
    at,
    wide: 1.8,
    low: front.foot(at) - 0.4,
    high: front.foot(at) + 2.62,
    arch: 0.9,
    deep: THICK,
    inner: CREAM,
  }));
  const hallWindows = [1.4, 3.72, 6.05, 8.3].map((at): Opening => ({
    at,
    wide: 0.82,
    low: y0 + 3.75,
    high: y0 + 4.85,
    deep: 0.2,
  }));

  const cornerTop = y0 + CORNER.top;
  const cornerEast = line([CORNER.long, WIDE - CORNER.wide], [CORNER.long, WIDE], cornerTop);
  const cornerNorth = line([0, WIDE - CORNER.wide], [CORNER.long, WIDE - CORNER.wide], cornerTop);
  const wideArch: Opening = {
    at: 1.42,
    wide: 1.62,
    low: cornerEast.foot(1.4) - 0.4,
    high: cornerEast.foot(1.4) + 2.75,
    arch: 0.81,
    deep: THICK,
    inner: CREAM,
  };
  const smallArches = [1, 2.55, 4.1, 5.65].map((at): Opening => ({
    at,
    wide: 1.12,
    low: cornerNorth.foot(at) - 0.4,
    high: cornerNorth.foot(at) + 2.6,
    arch: 0.7,
    deep: THICK,
    inner: CREAM,
  }));

  const passTop = y0 + 9;
  const pass = line([LONG, WIDE], [LONG, 0], passTop);
  const gate: Opening = {
    at: WIDE / 2,
    wide: 6.4,
    low: pass.foot(WIDE / 2) - 0.6,
    high: pass.foot(WIDE / 2) + 4.5,
    arch: 3.1,
    deep: 0.6,
  };
  // Above the top of the wide arch.
  const ceiling = gate.high + 0.3;
  const over = { from: LONG, to: LONG + 8.4, north: -0.4, south: WIDE };
  const passNorth = line([over.from, over.north], [over.to, over.north], passTop);
  const passSouth = line([over.to, over.south], [over.from, over.south], passTop);
  const way = (face: typeof pass, at: number): Opening => ({
    at,
    wide: 3.4,
    low: face.foot(at) - 0.6,
    high: ceiling - 0.6,
    deep: 0.5,
  });
  const ways = [way(passNorth, 4.1), way(passSouth, 2.1)] as const;

  const leaf = (at: number, y: number, paint: Paint, wide = 1.15, high = 2.05) => ({
    at,
    wide,
    low: y + 0.12,
    high: y + 0.12 + high,
    deep: 0.12,
    paint,
    leaves: 2,
  });

  const pillars = (face: typeof pass, openings: Opening[], from = 0, until = face.long) => {
    const sorted = openings.toSorted((a, b) => a.at - b.at);
    const edges = [
      from,
      ...sorted.flatMap(({ at, wide }) => [at - wide / 2, at + wide / 2]),
      until,
    ];
    return Array.from({ length: edges.length / 2 }, (_, i): Barrier | undefined => {
      const [a, b] = [edges[i * 2]!, edges[i * 2 + 1]!];
      if (b - a < 0.05) return undefined;
      return {
        ring: [
          spot(face, a, 0),
          spot(face, b, 0),
          spot(face, b, -(openings[0]!.deep ?? THICK)),
          spot(face, a, -(openings[0]!.deep ?? THICK)),
        ],
        low: face.foot(a) - 1,
        high: face.top,
      };
    }).filter((one) => one !== undefined);
  };
  const solidPart = (u0: number, u1: number, v0: number, v1: number, high: number): Barrier => ({
    ring: [p(u0, v0), p(u1, v0), p(u1, v1), p(u0, v1)],
    low: y0 - 2,
    high,
  });

  return {
    draw(to, detail) {
      // --- North
      const low = { ...northern, top: tops[0] };
      const high = { ...northern, top: tops[1] };
      const [eastPart, westPart] = [
        [0, LONG - step],
        [LONG - step, LONG],
      ] as [[number, number], [number, number]];
      const parts: [typeof low, [number, number], Paint][] = [
        [high, eastPart, PEACH],
        [low, westPart, ROSE],
      ];
      for (const [face, span, paint] of parts) {
        const own = [...northArches, ...northWindows].filter(
          ({ at }) => at > span[0] && at < span[1],
        );
        wall(
          to,
          face,
          [{ to: face.top, paint }],
          detail === 2 ? northArches.filter((one) => own.includes(one)) : own,
          detail,
          span,
        );
        const [u0, u1] = [LONG - span[1], LONG - span[0]];
        const ring = [p(u0, -3.4), p(u1, -3.4), p(u1, 0), p(u0, 0)];
        // Its front is the wall with the arches.
        plainHouse(
          to,
          ring,
          foot,
          { floor: face.top - 0.7, top: face.top },
          { wall: paint, floor: ROOF },
          // Inside, the covered way goes on.
          u0 === 0 ? [1, 2, 3] : [2, 3],
        );
      }
      const joint = line([step, 0], [step, -3.4], tops[1]);
      fill(to, joint, field(0, 3.4, tops[0] - 0.8, tops[1]), PEACH);
      // The alley from the north-west comes in under the first arch, so the west end is open below.
      const end = line([0, 0], [0, -3.4], tops[0]);
      const entry: Opening = {
        at: 2.05,
        wide: 2.3,
        low: end.foot(2) - 0.5,
        high: end.foot(2) + 2.9,
        deep: 0.3,
      };
      wall(to, end, [{ to: tops[0], paint: ROSE }], [entry], detail);
      const colours = [WOOD, BLUE, GREEN, WOOD, BLUE];
      coveredWay(
        to,
        northern,
        {
          arches: northArches,
          span: [0.2, LONG - 0.3],
          deep: DEEP + 0.5,
          thick: THICK,
          ceiling: y0 + 4.25,
          doors: northArches
            .filter((_, i) => i % 3 !== 1)
            .map((one, i) => leaf(one.at, northern.foot(one.at), colours[i % 5]!)),
          openEnds: { end: true },
        },
        { wall: CREAM, floor: FLOOR },
        detail,
      );
      if (detail === 0) imposts(to, northern, northArches, THICK, ROSE);

      // --- South
      wall(
        to,
        southern,
        [{ to: southern.top, paint: ROSE }],
        detail === 2 ? southArches : [...southArches, ...southWindows],
        detail,
      );
      plainHouse(
        to,
        [p(CORNER.long, WIDE), p(LONG, WIDE), p(LONG, WIDE + 3.4), p(CORNER.long, WIDE + 3.4)],
        foot,
        { floor: southern.top - 0.7, top: southern.top },
        { wall: ROSE, floor: ROOF },
        [0],
      );
      coveredWay(
        to,
        southern,
        {
          arches: southArches,
          span: [0, southern.long - 0.3],
          deep: DEEP,
          thick: THICK,
          ceiling: y0 + 3.75,
          doors: southArches
            .slice(1)
            .filter((_, i) => i % 3 !== 2)
            .map((one, i) => leaf(one.at, southern.foot(one.at), colours[(i + 2) % 5]!)),
          openEnds: { start: true },
        },
        { wall: CREAM, floor: FLOOR },
        detail,
      );

      // --- The corner that stands out
      wall(to, cornerEast, [{ to: cornerTop, paint: ROSE }], [wideArch], detail);
      wall(to, cornerNorth, [{ to: cornerTop, paint: ROSE }], smallArches, detail);
      const inner = [
        p(0, WIDE - CORNER.wide),
        p(CORNER.long, WIDE - CORNER.wide),
        p(CORNER.long, WIDE + 3.4),
        p(0, WIDE + 3.4),
      ];
      plainHouse(
        to,
        inner,
        foot,
        { floor: cornerTop - 0.45, top: cornerTop },
        { wall: ROSE, floor: ROOF },
        [0, 1, 3],
      );
      // Above the southern arcade its side is seen.
      coveredWay(
        to,
        cornerNorth,
        {
          arches: smallArches,
          span: [0.02, CORNER.long - 0.02],
          deep: CORNER.wide + DEEP,
          thick: THICK,
          ceiling: y0 + 3.4,
          doors: [leaf(3.2, cornerNorth.foot(3), WOOD)],
          openEnds: { end: true },
        },
        { wall: CREAM, floor: FLOOR },
        detail,
      );
      if (detail < 2)
        wall(
          to,
          otherSide(cornerEast, THICK, y0 + 3.4),
          [{ to: y0 + 3.4, paint: { ...CREAM, covered: true } }],
          [{ ...wideArch, at: cornerEast.long - wideArch.at, deep: 0 }],
          detail,
        );

      // --- The former town hall
      wall(
        to,
        front,
        [{ to: hallTop, paint: ROSE }],
        detail === 2 ? hallArches : [...hallArches, ...hallWindows],
        detail,
      );
      plainHouse(
        to,
        [p(-12.5, -1), p(0, -1), p(0, 13), p(-12.5, 13)],
        foot,
        { floor: hallTop - 0.8, top: hallTop },
        { wall: ROSE, floor: ROOF },
        [1],
      );
      // Beside the arches, and above the corner.
      const side = line([0, -1], [0, 13], hallTop);
      wall(to, side, [{ to: hallTop, paint: ROSE }], [], detail, [0, 1]);
      fill(
        to,
        side,
        [
          [1 + front.long, cornerTop - 0.6],
          [14, cornerTop - 0.6],
          [14, hallTop],
          [1 + front.long, hallTop],
        ],
        ROSE,
      );
      coveredWay(
        to,
        front,
        {
          arches: hallArches,
          span: [0, front.long],
          deep: 2.4,
          thick: THICK,
          ceiling: y0 + 3.3,
          doors: [leaf(6.25, front.foot(6), { colour: colour("#6d6660"), layer: "metal" }, 1, 2)],
        },
        { wall: CREAM, floor: FLOOR },
        detail,
      );
      const board: [number, number] = [5.3, 7];
      if (detail < 2) {
        for (const one of hallWindows) glazed(to, front, one, FRAME, detail);
        // The board over the door has a text that no picture shows well enough. It stays empty.
        block(to, front, board, [y0 + 3.05, y0 + 3.4], [0, 0.06], {
          colour: colour("#a9a49a"),
          layer: "metal",
        });
        for (const one of [...northWindows, ...southWindows]) {
          const face = northWindows.includes(one) ? northern : southern;
          if (one.wide < 0.3) fill(to, face, shapeOf(one, detail), DARK, { out: -0.22 });
          else glazed(to, face, one, FRAME, detail, { leaves: 1 });
        }
        shutters(
          to,
          southern,
          { at: 25 - CORNER.long, wide: 0.9, low: y0 + 4, high: y0 + 5.3 },
          WOOD,
          detail,
        );
      }
      if (detail === 0) {
        // The staff of the flag, without a flag.
        block(to, behind(front, 0.4), [6.1, 6.16], [hallTop - 0.5, hallTop + 3], [0, 0.06], {
          colour: colour("#b9b6ae"),
          layer: "metal",
        });
        for (const u of [6.6, 17.4, 30.4, 39.6]) lantern(to, northern, fromWest(u), y0 + 4.5, 0);
        for (const u of [14.9, 27.7]) lantern(to, southern, u - CORNER.long, y0 + 3.9, 0);
        lantern(to, front, 7.2, y0 + 3.5, 0);
      }
      for (const u of [3.4, 8, 12.6, 17, 22]) spout(to, northern, fromWest(u), y0 + 5.7, detail);
      for (const u of [28.6, 32, 35.4, 39, 42.4]) spout(to, northern, fromWest(u), y0 + 8, detail);
      for (const u of [10, 15, 20.4, 26, 31.4, 37])
        spout(to, southern, u - CORNER.long, y0 + 5.6, detail);

      // --- The house over the passage: only its place, its arch and its roof are certain enough
      wall(to, pass, [{ to: passTop, paint: PEACH }], [gate], detail);
      wall(to, passNorth, [{ to: passTop, paint: PEACH }], [ways[0]], detail);
      wall(to, passSouth, [{ to: passTop, paint: PEACH }], [ways[1]], detail);
      const eastWall = line([over.to, over.north], [over.to, over.south], passTop);
      wall(to, eastWall, [{ to: passTop, paint: PEACH }]);
      const ring = [
        p(over.from, over.north),
        p(over.to, over.north),
        p(over.to, over.south),
        p(over.from, over.south),
      ];
      flatRoof(to, ring, passTop - 0.8, passTop, { wall: PEACH, floor: ROOF });
      const under: Paint = { ...PEACH, covered: true };
      to.level(ring, ceiling, under, true);
      const last = line([over.to - 1.4, WIDE], [over.to - 1.4, over.north], ceiling);
      const doors = [2.6, 7.4].map((at) => leaf(at, last.foot(at), WOOD));
      wall(to, last, [{ to: ceiling, paint: under }], detail === 2 ? [] : doors, detail);
      for (const one of doors)
        panel(
          to,
          last,
          [one.at - one.wide / 2, one.at + one.wide / 2],
          [one.low, one.high],
          detail === 2 ? 0.02 : -0.12,
          { ...WOOD, covered: true },
        );
      if (detail < 2)
        for (const [face, one, thick] of [
          [pass, gate, 0.6],
          [passNorth, ways[0], 0.5],
          [passSouth, ways[1], 0.5],
        ] as const)
          wall(
            to,
            otherSide(face, thick, ceiling),
            [{ to: ceiling, paint: under }],
            [{ ...one, at: face.long - one.at, deep: 0 }],
            detail,
          );
    },
    barriers: [
      ...pillars(northern, northArches),
      ...pillars(southern, southArches),
      ...pillars(front, hallArches),
      ...pillars(cornerNorth, smallArches),
      ...pillars(cornerEast, [wideArch]),
      ...pillars(pass, [gate]),
      ...pillars(passNorth, [ways[0]]),
      ...pillars(passSouth, [ways[1]]),
      solidPart(2.4, LONG, -3.4, -DEEP - 0.5, tops[1]),
      solidPart(0, LONG, WIDE + DEEP, WIDE + 3.4, southern.top),
      solidPart(-12.5, -2.4, -1, 13, hallTop),
      solidPart(-2.4, 0, -1, 0.3, hallTop),
      solidPart(-2.4, 0, WIDE - CORNER.wide, 13, hallTop),
      solidPart(over.to - 1.4, over.to, over.north, over.south, passTop),
    ],
    marks: [
      { at: northern.at(8, y0 + 4.4, 0.1), about: 0 },
      { at: pass.at(WIDE / 2, y0 + 7, 0.1), about: 1 },
    ],
    views: [
      {
        eye: [p(38, 8.4)[0], y0 + 2.4, p(38, 8.4)[1]],
        to: [p(2, 5)[0], y0 + 3.2, p(2, 5)[1]],
      },
    ],
  };
};
