// The old El Feth school: a long building of bare stone above the road, with a deep, tall entrance.
//
// Its places along the front were worked out from two photographs, one from the south-east and one from the north, with
// the length of the roof on the aerial view as their scale. The court behind it is known from pictures of the years
// around 1950 to 1970 only.

import type { Point } from "../../core/shapes.ts";
import { cloth, flatRoof, floorsOf, spot } from "../shapes/building.ts";
import { colour, lighter, type Paint, type Place } from "../shapes/builder.ts";
import { barred, door, glazed, spout, surround } from "../shapes/joinery.ts";
import {
  block,
  fill,
  field,
  otherWay,
  prism,
  reveal,
  shapeOf,
  straight,
  wall,
  type Opening,
} from "../shapes/masonry.ts";
import type { Make } from "./landmark.ts";

const STONE: Paint = { colour: colour("#bb9c7e"), layer: "stone", worn: 0.35 };
const ROUGH: Paint = { colour: colour("#c0a68a"), layer: "stone", worn: 0.2 };
const PATCH: Paint = { colour: colour("#c2a07e"), layer: "worn", worn: 0.5 };
const PLASTER: Paint = { colour: colour("#d9cbb4"), layer: "render", worn: 0.4 };
const WHITE: Paint = { colour: colour("#eeebe2"), layer: "render" };
const CEMENT: Paint = { colour: colour("#a39a90"), layer: "render" };
const RUBBLE: Paint = { colour: colour("#bba083"), layer: "stony" };
const STEP: Paint = { colour: colour("#b39b80"), layer: "worn" };
const ROOF: Paint = { colour: colour("#b9a48a"), layer: "worn", worn: 0.3 };
const SLAB: Paint = { colour: colour("#b3a897"), layer: "worn", worn: 0.3 };
const IRON: Paint = { colour: colour("#6b3f36"), layer: "metal" };
const DOOR: Paint = { colour: colour("#5c4a3a"), layer: "wood" };

const LONG = 41.5;
const DEEP = 8.4;
/** The deep entrance, in metres from the north end. */
const GATE = { from: 29.8, to: 32, deep: 4.4, high: 6.2 };
/** Middles of the upper windows. */
const NORTH = [2.2, 4.3, 7.5, 11.4, 14.5, 18.1, 20.9, 23.95, 25.95, 27.95];
const SOUTH = [33.95, 36.2, 38.7, 40.4];
const COURT = { from: 1.3, to: 27.3, wide: 6.8 };
const STAIR = { from: 30.9, to: 24.6, wide: 1.7 };

export const oldElFeth: Make = (ground, sites) => {
  const ring = sites["el-feth-old"]![0]!.shape[0]!;
  const north = ring.toSorted((a, b) => a[1] - b[1]).slice(0, 2);
  const south = ring.toSorted((a, b) => a[1] - b[1]).slice(2);
  const [a, b] = [north, south].map((two) => two.toSorted((p, q) => q[0] - p[0])[0]!) as [
    Point,
    Point,
  ];
  const [ux, uz] = [(b[0] - a[0]) / LONG, (b[1] - a[1]) / LONG];
  /** `u` metres from the north end, `v` metres behind the front. */
  const p = (u: number, v: number): Point => [a[0] + ux * u - uz * v, a[1] + uz * u + ux * v];
  const land = (u: number, v: number) => ground.at(...p(u, v));

  // --- The slope before the school
  const wallAt = (u: number) => (u < 17 ? 8.9 - (u / 17) * 0.95 : 7.95 - ((u - 17) / 24) * 0.35);
  const ends = (u: number) =>
    Math.max(0, Math.min(1, (u + 1) / 5)) * Math.max(0, Math.min(1, (42.5 - u) / 5));
  const door0 = land(30.9, 0) + 0.55;
  const foot = (u: number) => land(u, 0) + 0.12 + 0.43 * ends(u);
  const road = (u: number) => land(u, -wallAt(u) - 0.8);
  const crest = (u: number) => Math.min(road(u) + 0.15 + 1.45 * ends(u), foot(u) - 0.1);
  /** Where the stair runs at a distance from the front, and how high it is there. */
  const stairEnd = wallAt(STAIR.to) + 0.4;
  const stairAt = (out: number) =>
    STAIR.from + ((STAIR.to - STAIR.from) * Math.max(0, out - 0.5)) / (stairEnd - 0.5);
  const stairHigh = (out: number) => {
    const t = Math.max(0, Math.min(1, (out - 0.5) / (stairEnd - 0.5)));
    const low = road(STAIR.to) + 0.05;
    return door0 + (low - door0) * t;
  };
  const slope = (u: number, out: number) => {
    const t = Math.min(1, Math.max(0, out / wallAt(u)));
    const plain = foot(u) + (crest(u) - foot(u)) * (t * t * (3 - 2 * t) * 0.5 + t * 0.5);
    const beside = Math.max(0, Math.abs(u - stairAt(out)) - STAIR.wide / 2 - 0.15);
    const uneven = 0.05 * Math.sin(u * 2.3 + out * 1.7) * Math.sin(u * 0.9 - out * 2.9);
    return Math.min(plain + uneven * Math.min(1, beside), stairHigh(out) - 0.12 + beside * 0.8);
  };
  const rowsOf = (across: number, along: number): Place[][] =>
    Array.from({ length: across + 1 }, (_, i) =>
      Array.from({ length: along + 1 }, (_, k): Place => {
        const u = LONG + 1 - ((LONG + 2) * k) / along;
        const out = wallAt(u) * (1 - i / across);
        const [x, z] = p(u, -out);
        return [x, slope(u, out), z];
      }),
    );

  // --- The front. It runs from the north end to the south end.
  const seam = GATE.from - 0.25;
  const top = door0 + GATE.high + 0.75;
  const tops = [top + 0.32, top] as const;
  const front = straight(p(0, 0), p(LONG, 0), tops[0], (x, z) =>
    foot(Math.hypot(x - a[0], z - a[1])),
  );
  const upper = (at: number): Opening => ({
    at,
    wide: 0.78,
    low: top - 2.95,
    high: top - 1.72,
    deep: 0.16,
  });
  const northern = NORTH.map(upper);
  const southern = SOUTH.map(upper);
  const lower = [35.6, 39.8].map((at): Opening => ({
    at,
    wide: 1.1,
    low: foot(at) + 1.35,
    high: foot(at) + 2.75,
    deep: 0.22,
  }));
  const holes = [1.9, 6.1, 9.2, 13.2, 16.4, 22.3, 26.6].map((at, i): Opening => ({
    at,
    wide: 0.2,
    low: foot(at) + 2.1 - (i % 2) * 0.35,
    high: foot(at) + 2.35 - (i % 2) * 0.35,
    deep: 0.2,
  }));
  const gate: Opening = {
    at: (GATE.from + GATE.to) / 2,
    wide: GATE.to - GATE.from,
    low: door0 - 0.4,
    high: door0 + GATE.high,
    deep: GATE.deep,
  };

  // --- The court
  const yard = Math.max(land(COURT.to, DEEP), land(COURT.to, DEEP + COURT.wide)) + 0.15;
  const back = straight(p(LONG, DEEP), p(0, DEEP), tops[1], (x, z) => ground.at(x, z));
  const fromSouth = (u: number) => LONG - u;
  const tall = [3.4, 5.2, 7, 10.2, 13.6, 17, 20.4, 23.8].map((u, i): Opening => ({
    at: fromSouth(u),
    wide: 0.95,
    low: yard + (i === 3 ? 0.05 : 0.55),
    high: yard + 2.5,
    deep: 0.2,
  }));
  const [c0, c1, v0, v1] = [COURT.from, COURT.to, DEEP, DEEP + COURT.wide];
  const wallTop = yard + 3.4;
  const northWall = straight(p(c0, v0), p(c0, v1), wallTop + 1.4, () => yard);
  const southWall = straight(p(c1, v1), p(c1, v0), wallTop, () => yard);
  const westWall = straight(p(c0, v1), p(c1, v1), wallTop, () => yard);

  const outline = [p(0, 0), p(LONG, 0), p(LONG, DEEP), p(0, DEEP)];
  const cut = [p(seam, 0), p(seam, DEEP)] as const;
  const buttresses = [29.1, 24.85, 20.05];

  return {
    draw(to, detail) {
      const openings = detail === 2 ? [gate] : [...northern, ...southern, ...lower, ...holes, gate];
      wall(
        to,
        front,
        [{ to: tops[0], paint: STONE }],
        openings.filter(({ at }) => at < seam),
        detail,
        [0, seam],
      );
      wall(
        to,
        { ...front, top: tops[1] },
        [{ to: tops[1], paint: STONE }],
        openings.filter(({ at }) => at > seam),
        detail,
        [seam, LONG],
      );
      // The deep entrance: its end, its ceiling and its sides belong to the opening.
      const inner: Opening = {
        at: gate.at + 0.35,
        wide: 1.05,
        low: door0,
        high: door0 + 1.95,
        deep: 0.15,
      };
      const end = straight(
        spot(front, 0, -GATE.deep),
        spot(front, LONG, -GATE.deep),
        tops[1],
        () => door0,
      );
      const shaded: Paint = { ...PATCH, covered: true };
      wall(to, end, [{ to: gate.high, paint: shaded }], detail === 2 ? [] : [inner], detail, [
        GATE.from,
        GATE.to,
      ]);
      if (detail < 2) door(to, end, inner, { ...DOOR, covered: true }, detail);
      to.level(
        [p(GATE.from, 0), p(GATE.to, 0), p(GATE.to, GATE.deep), p(GATE.from, GATE.deep)],
        door0,
        { ...STEP, covered: true },
      );

      for (const one of [...northern, ...southern]) {
        if (detail === 2) fill(to, front, shapeOf(one, 2), WHITE, { out: 0.03 });
        else glazed(to, front, one, WHITE, detail);
        surround(to, front, one, 0.11, WHITE, detail);
      }
      for (const one of lower) {
        if (detail === 2) fill(to, front, shapeOf(one, 2), IRON, { out: 0.03 });
        else barred(to, front, one, IRON, detail);
        surround(to, front, one, 0.17, CEMENT, detail);
      }
      if (detail < 2) {
        for (const one of holes) fill(to, front, shapeOf(one, detail), IRON, { out: -0.2 });
        // Where the wall was plastered against the damp.
        for (const [u0, u1, high] of [
          [0.4, 8.6, 2.1],
          [9.4, 18.9, 2.6],
          [21.2, 23.9, 1.9],
          [33, 34.7, 1.5],
        ] as const)
          fill(
            to,
            front,
            [
              [u0, foot(u0) - 0.3],
              [u1, foot(u1) - 0.3],
              [u1 - 0.25, foot(u1) + high * 0.86],
              [u0 + (u1 - u0) * 0.6, foot(u0) + high * 1.02],
              [u0 + 0.2, foot(u0) + high * 0.94],
            ],
            PATCH,
            { out: 0.02 },
          );
        for (const u of [5.9, 9.2, 13, 17, 22.4, 24.6, 35.1])
          spout(to, front, u, (u < seam ? tops[0] : tops[1]) - 0.95, detail);
      }
      for (const u of buttresses) {
        const [low, high] = [foot(u) - 0.4, foot(u) + 2.6];
        const sides: [Point, Point][] = [[p(u - 0.55, 0), p(u + 0.55, 0)]];
        const [l, r] = sides[0]!;
        const [fl, fr] = [p(u - 0.55, -1.9), p(u + 0.55, -1.9)];
        const at = ([x, z]: Point, y: number): Place => [x, y, z];
        to.quad([at(fr, low), at(fl, low), at(l, high), at(r, high)], STONE);
        to.quad([at(fl, low), at(l, low), at(l, high), at(l, high)], STONE);
        to.quad([at(r, low), at(fr, low), at(r, high), at(r, high)], STONE);
      }

      // --- Roof, back and ends
      const roofs: [Point[], number][] = [
        [[outline[0]!, cut[0], cut[1], outline[3]!], tops[0]],
        [[cut[0], outline[1]!, outline[2]!, cut[1]], tops[1]],
      ];
      for (const [part, high] of roofs)
        flatRoof(to, part, high - 0.4, high, { wall: STONE, floor: ROOF }, 0.4);
      to.upright(cut[0], cut[1], tops[1] - 0.4, tops[0], STONE);
      for (const [from, until, high] of [
        [outline[1]!, outline[2]!, tops[1]],
        [outline[3]!, outline[0]!, tops[0]],
      ] as const)
        wall(
          to,
          straight(from, until, high, (x, z) => ground.at(x, z)),
          [{ to: high, paint: STONE }],
        );
      const [s0, s1] = [fromSouth(c1), fromSouth(c0)];
      wall(to, back, [{ to: tops[1], paint: PLASTER }], detail === 2 ? [] : tall, detail, [s0, s1]);
      wall(to, back, [{ to: tops[1], paint: STONE }], [], detail, [0, s0]);
      wall(to, back, [{ to: tops[1], paint: STONE }], [], detail, [s1, LONG]);
      fill(to, back, field(fromSouth(seam), LONG, tops[1] - 0.1, tops[0]), STONE);
      for (const one of tall) {
        if (detail === 2) fill(to, back, shapeOf(one, 2), IRON, { out: 0.03 });
        else barred(to, back, one, IRON, detail);
        surround(to, back, one, 0.13, WHITE, detail);
      }

      // --- The court with its bench and the outside stair
      to.level([p(c0, v0), p(c1, v0), p(c1, v1), p(c0, v1)], yard, SLAB);
      const bench = [p(c0, v1 - 1.35), p(c1, v1 - 1.35), p(c1, v1), p(c0, v1)];
      prism(to, bench, yard - 0.05, yard + 0.42, SLAB);
      for (const [face, high] of [
        [northWall, wallTop + 1.4],
        [southWall, wallTop],
        [westWall, wallTop],
      ] as const) {
        const own = otherWay(face, 0.3, (x, z) => ground.at(x, z));
        wall(to, own, [{ to: high, paint: STONE }]);
        fill(to, face, field(0, face.long, yard - 0.1, high), PLASTER);
        block(to, face, [0, face.long], [high - 0.02, high + 0.06], [-0.3, 0.02], PLASTER);
      }
      // It climbs along the north wall towards the school, over a flat arch.
      const deep = 1.1;
      const rise: Point[] = [
        [1.25, wallTop + 0.6],
        [5.35, yard + 0.42],
      ];
      const flight = straight(p(c0 + deep, v0), p(c0 + deep, v1), wallTop, () => yard);
      const arch: Opening = {
        at: 2.55,
        wide: 1.75,
        low: yard,
        high: yard + 1.45,
        arch: 0.75,
        deep,
      };
      const passage: Opening = {
        at: 0.62,
        wide: 1,
        low: yard,
        high: yard + 2.75,
        arch: 0.25,
        deep: 0.35,
      };
      const side: Point[] = [
        [0, yard - 0.05],
        [5.45, yard - 0.05],
        rise[1]!,
        rise[0]!,
        [0, wallTop + 0.6],
      ];
      const free = [arch, passage].map((one) => ({ one, ring: shapeOf(one, detail) }));
      fill(to, flight, side, PLASTER, {
        holes: free.map(({ ring }) => ring.map(([s, y]): Point => [s, Math.max(y, yard + 0.02)])),
      });
      for (const { one, ring } of free) {
        reveal(to, flight, ring, one.deep!, PLASTER);
        fill(to, flight, ring, one === passage ? DOOR : PLASTER, { out: -one.deep! });
      }
      const steps = detail === 0 ? 17 : 1;
      const at = (s: number, y: number, out: number): Place => flight.at(s, y, out);
      const [[hs, hy], [ls, ly]] = rise as [Point, Point];
      if (detail === 0)
        for (let i = 0; i < steps; i++) {
          const s = hs + ((ls - hs) * i) / steps;
          const e = hs + ((ls - hs) * (i + 1)) / steps;
          const y = hy + ((ly - hy) * i) / steps;
          block(to, flight, [s, e], [y - 0.3, y], [-deep, -0.16], SLAB);
        }
      to.quad([at(ls, ly, -0.16), at(ls, ly, -deep), at(hs, hy, -deep), at(hs, hy, -0.16)], SLAB);
      to.quad([at(hs, hy, -0.02), at(hs, hy, -deep), at(0, hy, -deep), at(0, hy, -0.02)], SLAB);
      // A low wall beside the steps.
      fill(
        to,
        flight,
        [
          [hs, hy - 0.05],
          [ls, ly - 0.05],
          [ls, ly + 0.3],
          [hs, hy + 0.55],
        ],
        PLASTER,
        { out: 0.02 },
      );

      // --- The slope, the stair on it and the retaining wall
      cloth(to, rowsOf(detail === 2 ? 3 : 9, detail === 2 ? 14 : 44), RUBBLE);
      if (detail < 2) {
        const count = detail === 0 ? 15 : 8;
        for (let i = 0; i < count; i++) {
          const [o0, o1] = [i, i + 1].map((k) => 0.35 + ((stairEnd - 0.35) * k) / count) as [
            number,
            number,
          ];
          const [m0, m1] = [stairAt(o0), stairAt(o1)];
          const half = STAIR.wide / 2;
          const y = stairHigh((o0 + o1) / 2);
          prism(
            to,
            [p(m0 - half, -o0), p(m1 - half, -o1), p(m1 + half, -o1), p(m0 + half, -o0)],
            y - 0.35,
            y,
            { ...STEP, colour: lighter(STEP.colour, 0.94 + 0.05 * (i % 3)) },
          );
          // A row of stones along its southern side.
          prism(
            to,
            [
              p(m0 + half, -o0),
              p(m1 + half, -o1),
              p(m1 + half + 0.28, -o1),
              p(m0 + half + 0.28, -o0),
            ],
            y - 0.35,
            y + 0.2,
            ROUGH,
          );
        }
      }
      const parts = detail === 2 ? 6 : 22;
      const gap = [STAIR.to - STAIR.wide / 2 - 0.05, STAIR.to + STAIR.wide / 2 + 0.33] as const;
      const spans: [number, number, number][] = [
        [0, gap[0], Math.round(parts * 0.6)],
        [gap[1], LONG, Math.round(parts * 0.4)],
      ];
      for (const [from, until, count] of spans)
        for (let i = 0; i < count; i++) {
          const [u0, u1] = [i, i + 1].map((k) => from + ((until - from) * k) / count) as [
            number,
            number,
          ];
          const [y0, y1] = [u0, u1].map((u) => crest(u) + 0.1 * ends(u)) as [number, number];
          const [f0, f1] = [u0, u1].map((u) => road(u) - 0.5) as [number, number];
          const [w0, w1] = [wallAt(u0), wallAt(u1)];
          const place = (u: number, out: number, y: number): Place => {
            const [x, z] = p(u, -out);
            return [x, y, z];
          };
          // Its stones are twice as large as those of the school.
          const on = {
            along: [u1 / 2, u0 / 2] as [number, number],
            up: [0, (y0 - f0) / 2] as [number, number],
            tall: (y0 - f0) / 2,
          };
          to.quad(
            [
              place(u1, w1 + 0.12, f1),
              place(u0, w0 + 0.12, f0),
              place(u0, w0, y0),
              place(u1, w1, y1),
            ],
            ROUGH,
            on,
          );
          to.quad(
            [
              place(u1, w1, y1),
              place(u0, w0, y0),
              place(u0, w0 - 0.45, y0),
              place(u1, w1 - 0.45, y1),
            ],
            ROUGH,
          );
          to.quad(
            [
              place(u0, w0 - 0.45, y0 - 0.5),
              place(u1, w1 - 0.45, y1 - 0.5),
              place(u1, w1 - 0.45, y1),
              place(u0, w0 - 0.45, y0),
            ],
            ROUGH,
          );
          if (i === 0 || i === count - 1) {
            const [u, w, y, f] = i ? [u1, w1, y1, f1] : [u0, w0, y0, f0];
            const [n, m] = i ? [w - 0.45, w + 0.12] : [w + 0.12, w - 0.45];
            to.quad([place(u, n, f), place(u, m, f), place(u, m, y), place(u, n, y)], ROUGH);
          }
        }
    },
    barriers: [
      // The entrance stays open up to its door.
      {
        ring: [p(0, 0), p(GATE.from, 0), p(GATE.from, DEEP), p(0, DEEP)],
        low: door0 - 4,
        high: tops[0],
      },
      {
        ring: [
          p(GATE.from, GATE.deep),
          p(GATE.to, GATE.deep),
          p(GATE.to, DEEP),
          p(GATE.from, DEEP),
        ],
        low: door0 - 4,
        high: tops[1],
      },
      {
        ring: [p(GATE.to, 0), p(LONG, 0), p(LONG, DEEP), p(GATE.to, DEEP)],
        low: door0 - 4,
        high: top,
      },
      { ring: [p(c0, v0), p(c1, v0), p(c1, v1), p(c0, v1)], low: yard - 3, high: wallTop },
      ...buttresses.map((u) => ({
        ring: [p(u - 0.55, 0), p(u - 0.55, -1.7), p(u + 0.55, -1.7), p(u + 0.55, 0)],
        low: foot(u) - 2,
        high: foot(u) + 1.6,
      })),
      ...[
        [0, 8],
        [8, 17],
        [17, STAIR.to - 0.95],
        // Its low end is stepped over, where an alley begins.
        [STAIR.to + 1.2, LONG - 2],
      ].map(([u0, u1]) => ({
        ring: [
          p(u0!, -wallAt(u0!) + 0.45),
          p(u0!, -wallAt(u0!)),
          p(u1!, -wallAt(u1!)),
          p(u1!, -wallAt(u1!) + 0.45),
        ],
        low: road(u0!) - 1,
        high: crest(u0!) + 0.4,
      })),
    ],
    floors: floorsOf(rowsOf(9, 44), 1),
    marks: [
      { at: front.at(GATE.to, door0 + 2, 0.1), about: 0 },
      { at: [...p(14, DEEP + 3)].toSpliced(1, 0, yard + 1.5) as unknown as Place, about: 1 },
    ],
    views: [
      {
        eye: [p(37, -15)[0], road(37) + 1.8, p(37, -15)[1]],
        to: [p(22, 0)[0], top - 3.5, p(22, 0)[1]],
      },
    ],
  };
};
