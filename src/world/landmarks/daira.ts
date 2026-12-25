// The seat of the daïra on the main road: a long ochre building with a porch in its middle and a garden before its end.
//
// Everything on its front was worked out from one photograph of 2016, taken at the junction before it. The camera was found
// with the corners of the building on the aerial view.

import { mix } from "../../core/space.ts";
import type { Point } from "../../core/shapes.ts";
import { flatRoof, spot } from "../shapes/building.ts";
import { colour, type Paint, type Place } from "../shapes/builder.ts";
import { barred, glazed, lantern, pipe, shutters } from "../shapes/joinery.ts";
import {
  block,
  field,
  fill,
  otherWay,
  panel,
  prism,
  shapeOf,
  straight,
  turnedBody,
  wall,
  type Opening,
} from "../shapes/masonry.ts";
import { finer, piecesOf } from "../shapes/stones.ts";
import type { Make } from "./landmark.ts";

const OCHRE: Paint = { colour: colour("#d2a46f"), layer: "render", worn: 0.25 };
const CLAY: Paint = { colour: colour("#b97d5f"), layer: "render", worn: 0.2 };
const FENCE: Paint = { colour: colour("#d6ab75"), layer: "render", worn: 0.45 };
const WHITE: Paint = { colour: colour("#e9e6de"), layer: "render" };
const ROOF: Paint = { colour: colour("#b9a48a"), layer: "worn", worn: 0.3 };
const SLATS: Paint = { colour: colour("#8d7a66"), layer: "metal" };
const DARK: Paint = { colour: colour("#33291f"), layer: "metal" };
const IRON: Paint = { colour: colour("#4b3a33"), layer: "metal" };
const TEAL: Paint = { colour: colour("#3f8d8b"), layer: "metal" };
const COOLER: Paint = { colour: colour("#cfccc4"), layer: "metal" };
const POLE: Paint = { colour: colour("#b8b8b4"), layer: "metal" };
const GREEN: Paint = { colour: colour("#0f6b3a"), layer: "render" };
const RED: Paint = { colour: colour("#c02032"), layer: "render" };

// Metres along the front from its northern end, and metres above the road there.
const NORTH = { to: 18, high: 13.7 };
const PORCH = { from: 18.5, to: 24, out: 1.2, high: 12 };
const SOUTH = { high: 11.7 };
/** The deep entrance, and the balcony over it. */
const GATE = { wide: 3.2, high: 5.8, deep: 2.6 };
const BALCONY = { wide: 3.5, low: 7.2, high: 10.3, deep: 1.7 };
const TALL_WINDOWS = [3.1, 7.1, 11.8, 15.8];
const RIBS = [9.4, 13.8, 17.7];
const PIPES = [2, 5.4, 10.9];
const COOLERS = [2.8, 5.1, 7.4, 9.8, 13.2, 16.5];
/** They step down beside the porch, like the stair behind them. */
const STAIR_WINDOWS: Point[] = [
  [26, 8],
  [28, 6.3],
  [30, 4.1],
];
/** Rooms that stand out over the street. */
const BAYS: Point[] = [
  [33, 41],
  [44, 49],
];
const BAY = { low: 5.9, high: 11.3, out: 0.85 };

/** One panel of the fence and the iron after it. */
const PANEL = 2.9;
const RAILING = 2.1;
const PANEL_HIGH = 3.4;
/** Where the photograph shows iron with a blue sheet behind it. */
const BLUE: Point = [-75.8, 493.5];

export const daira: Make = (ground, sites) => {
  const [building, garden] = sites["daira"]!.map(({ shape }) => shape[0]!) as [Point[], Point[]];
  const [nw, ne, se, sw] = building as [Point, Point, Point, Point];
  const land = (x: number, z: number) => ground.at(x, z);
  const foot = land(...nw);
  const long = Math.hypot(sw[0] - nw[0], sw[1] - nw[1]);
  const high = {
    north: foot + NORTH.high,
    porch: foot + PORCH.high,
    south: foot + SOUTH.high,
  };

  const front = straight(sw, nw, high.south, land);
  /** Along the front from the north, as in the photograph. The wall itself is measured from the south. */
  const s = (u: number) => long - u;
  const span = (u0: number, u1: number): [number, number] => [s(u1), s(u0)];
  const p = (u: number, out = 0) => spot(front, s(u), out);

  // The northern part is a building of its own height.
  const share = NORTH.to / long;
  const [cut, cutBack] = [p(NORTH.to), between(ne, se, share)];
  const northRing = [nw, ne, cutBack, cut];
  const southRing = [cut, cutBack, se, sw];
  const north = straight(cut, nw, high.north, land);
  const n = (u: number) => NORTH.to - u;
  const end = straight(nw, ne, high.north, land);

  const upper = TALL_WINDOWS.map((u): Opening => ({
    at: n(u),
    wide: 1.1,
    low: foot + 8.3,
    high: foot + 10.8,
    arch: 0.55,
    deep: 0.2,
  }));
  const lower = [3.1, 7.6].map((u): Opening => ({
    at: n(u),
    wide: 1.1,
    low: foot + 4,
    high: foot + 5,
    deep: 0.2,
  }));
  const steps = STAIR_WINDOWS.map(([u, y]): Opening => ({
    at: s(u),
    wide: 0.75,
    low: foot + y,
    high: foot + y + 1.3,
    arch: 0.38,
    deep: 0.2,
  }));
  const ends = [15.6, 17.6].map((at): Opening => ({
    at,
    wide: 0.55,
    low: foot + 10.1,
    high: foot + 10.9,
    arch: 0.27,
    deep: 0.2,
  }));

  // --- The porch
  const middle = (PORCH.from + PORCH.to) / 2;
  const [porchA, porchB] = [p(PORCH.to, PORCH.out), p(PORCH.from, PORCH.out)];
  const porch = straight(porchA, porchB, high.porch, land);
  const wide = PORCH.to - PORCH.from;
  const step = land(...p(middle, PORCH.out)) + 0.15;
  const gate: Opening = {
    at: wide / 2,
    wide: GATE.wide,
    low: step - 0.15,
    high: foot + GATE.high,
    arch: GATE.wide / 2,
    deep: GATE.deep,
  };
  const balcony: Opening = {
    at: wide / 2,
    wide: BALCONY.wide,
    low: foot + BALCONY.low,
    high: foot + BALCONY.high,
    arch: BALCONY.wide / 2,
    deep: BALCONY.deep,
  };
  const shoulder = 1.3;
  const flat = high.porch - shoulder;
  /** Its upper edge: level, with a round shoulder on both sides. */
  const crest = (parts: number): Point[] =>
    [0, 1].flatMap((side) =>
      Array.from({ length: parts + 1 }, (_, i): Point => {
        const t = ((side ? parts - i : i) / parts) * (Math.PI / 2);
        const x = shoulder * (1 - Math.cos(t));
        return [side ? wide - x : x, flat + shoulder * Math.sin(t)];
      }),
    );

  // --- The fence of the garden, on all sides but that of the building
  const at = garden.findIndex(([x, z]) => Math.hypot(x - nw[0], z - nw[1]) < 1);
  const line = [...garden.slice(at), ...garden.slice(0, at)];
  // The inner end at the building is left out: there the garden touches its northern wall.
  const pieces = along(line, PANEL, RAILING);
  const panels = pieces.filter(({ solid }) => solid);
  const railings = pieces.filter(({ solid }) => !solid);
  const blue = railings.toSorted((a, b) => away(a, BLUE) - away(b, BLUE))[0];

  return {
    draw(to, detail) {
      // --- The northern part
      wall(
        to,
        north,
        [{ to: high.north, paint: OCHRE }],
        detail === 2 ? [] : [...upper, ...lower],
        detail,
      );
      for (const one of upper) {
        const back = -(one.deep ?? 0);
        if (detail === 2) fill(to, north, shapeOf(one, 2), SLATS, { out: 0.03 });
        else {
          fill(to, north, shapeOf(one, detail), DARK, { out: back });
          const slats = { ...one, high: one.high - (one.arch ?? 0) + 0.12 };
          shutters(to, north, slats, SLATS, detail, { out: back + 0.02, slat: 0.12 });
        }
      }
      if (detail < 2) {
        for (const one of lower) barred(to, north, one, IRON, detail);
        const tops = [foot + 5.2, high.north + 0.02] as [number, number];
        for (const u of RIBS) block(to, north, [n(u) - 0.16, n(u) + 0.16], tops, [0, 0.14], OCHRE);
        for (const u of COOLERS) {
          const y = foot + 5.45;
          block(to, north, [n(u) - 0.42, n(u) + 0.42], [y, y + 0.8], [0.12, 0.72], COOLER);
        }
        lantern(to, north, n(2.9), foot + 11.4, detail);
        lantern(to, north, n(13), foot + 11.4, detail);
      }
      if (detail === 0) for (const u of PIPES) pipe(to, north, n(u), [foot - 0.2, foot + 11], DARK);
      wall(to, end, [{ to: high.north, paint: OCHRE }], detail === 2 ? [] : ends, detail);
      if (detail < 2)
        for (const one of ends) fill(to, end, shapeOf(one, detail), DARK, { out: -0.2 });
      // A long dark board with a name that cannot be read in the photograph.
      if (detail < 2)
        block(to, end, [1.6, 7.6], [high.north - 1.25, high.north - 0.05], [0, 0.12], DARK);
      wall(to, straight(ne, cutBack, high.north, land), [{ to: high.north, paint: OCHRE }]);
      to.upright(cutBack, cut, high.south - 0.6, high.north, OCHRE);
      flatRoof(to, northRing, high.north - 0.7, high.north, { wall: OCHRE, floor: ROOF });
      for (const corner of [nw, ne]) raised(corner, northRing);

      // --- The southern part
      wall(
        to,
        front,
        [{ to: high.south, paint: OCHRE }],
        detail === 2 ? [] : steps,
        detail,
        span(NORTH.to, long),
      );
      for (const one of steps)
        if (detail === 2) fill(to, front, shapeOf(one, 2), DARK, { out: 0.03 });
        else glazed(to, front, { ...one, arch: undefined }, SLATS, detail, { leaves: 1 });
      for (const [a, b] of [
        [cutBack, se],
        [se, sw],
      ] as const)
        wall(to, straight(a, b, high.south, land), [{ to: high.south, paint: OCHRE }]);
      flatRoof(to, southRing, high.south - 0.6, high.south, { wall: OCHRE, floor: ROOF });
      for (const [u0, u1] of BAYS) {
        const [low, top] = [foot + BAY.low, foot + BAY.high];
        block(to, front, span(u0, u1), [low, top], [0, BAY.out], CLAY);
        const bay = straight(p(u1, BAY.out), p(u0, BAY.out), top, land);
        const count = Math.round((u1 - u0) / 2.6);
        for (let i = 0; i < count; i++) {
          const x = ((u1 - u0) * (i + 0.5)) / count;
          const one = { at: x, wide: 0.95, low: low + 1.7, high: low + 4, arch: 0.47 };
          fill(to, bay, shapeOf(one, detail), DARK, { out: 0.02 });
          if (detail < 2) {
            const slats = { ...one, high: one.high - 0.4 };
            shutters(to, bay, slats, SLATS, 1, { out: 0.025 });
          }
        }
        if (detail < 2)
          for (const u of [u0 + 0.7, (u0 + u1) / 2, u1 - 0.7]) {
            const y = foot + 4.95;
            block(to, front, [s(u) - 0.42, s(u) + 0.42], [y, y + 0.8], [0.1, 0.7], COOLER);
          }
      }
      lantern(to, front, s(52), foot + 10, detail);

      // --- The porch with its deep entrance and the balcony
      wall(
        to,
        porch,
        [{ to: flat, paint: OCHRE }],
        detail === 2 ? [gate] : [gate, balcony],
        detail,
      );
      const over = crest(detail === 0 ? 7 : detail === 1 ? 3 : 1);
      const upperPart: Point[] = [[0, flat], ...over.slice(1, -1), [wide, flat]];
      fill(to, porch, upperPart, OCHRE);
      const deepest = 3.4;
      over.forEach((a, i) => {
        const b = over[i + 1];
        if (!b) return;
        // From the front edge back over the roof.
        to.quad(
          [
            porch.at(b[0], b[1], 0),
            porch.at(a[0], a[1], 0),
            porch.at(a[0], a[1], -deepest),
            porch.at(b[0], b[1], -deepest),
          ],
          OCHRE,
        );
      });
      const behind = otherWay(porch, deepest, land);
      fill(to, behind, upperPart, OCHRE);
      for (const x of [0, wide]) {
        const [a, b] = x
          ? [spot(porch, wide, 0), spot(porch, wide, -deepest)]
          : [spot(porch, 0, -deepest), spot(porch, 0, 0)];
        to.upright(a, b, foot - 1, flat, OCHRE, { foot });
      }
      const shaded: Paint = { ...OCHRE, covered: true };
      fill(to, porch, shapeOf(gate, detail), { ...DARK, covered: true }, { out: -GATE.deep });
      if (detail < 2) {
        fill(to, porch, shapeOf(balcony, detail), shaded, { out: -BALCONY.deep });
        const inner = field(wide / 2 - 0.6, wide / 2 + 0.6, balcony.low, balcony.low + 2.1);
        fill(to, porch, inner, { ...DARK, covered: true }, { out: -BALCONY.deep + 0.02 });
        // Darker bands: under the balcony, where a name is written, and over its arch.
        const [low, top] = [foot + GATE.high + 0.15, foot + BALCONY.low];
        panel(to, porch, [0.5, wide - 0.5], [low, top], 0.03, CLAY);
        block(to, porch, [0.25, wide - 0.25], [top - 0.12, top], [0, 0.12], CLAY);
        const line = foot + BALCONY.high + 0.25;
        block(to, porch, [0, wide], [line, line + 0.14], [0, 0.1], CLAY);
        lantern(to, porch, 0.8, foot + 10.4, detail);
      }
      flag(porch.at(wide / 2 + 0.6, high.porch, -1), detail === 2);

      // --- The fence
      for (const { a, b } of panels) {
        const own = straight(a, b, land(...a) + PANEL_HIGH, land);
        const base = Math.min(land(...a), land(...b)) - 0.4;
        const top = Math.max(land(...a), land(...b)) + PANEL_HIGH;
        const ring = piecesOf([a, b], 0.3)[0]!;
        prism(to, ring, base, top, FENCE);
        if (detail === 2) continue;
        // Small horns stand on both ends.
        for (const x of [0.17, own.long - 0.17])
          block(to, own, [x - 0.17, x + 0.17], [top, top + 0.4], [-0.15, 0.15], FENCE);
        if (own.long < 2) continue;
        const niche: Opening = {
          at: own.long / 2,
          wide: 1.05,
          low: top - 2.1,
          high: top - 0.62,
          arch: 0.5,
        };
        fill(to, own, shapeOf(niche, detail), WHITE, { out: 0.165 });
      }
      for (const one of railings) {
        const { a, b } = one;
        const own = straight(a, b, land(...a) + PANEL_HIGH, land);
        const base = Math.min(land(...a), land(...b)) - 0.4;
        const low = Math.max(land(...a), land(...b)) + 0.6;
        const top = low + 2.3;
        prism(to, piecesOf([a, b], 0.26)[0]!, base, low, FENCE);
        const [near, far] = [own, otherWay(own, 0, land)];
        if (one === blue) panel(to, own, [0, own.long], [low, top - 0.1], -0.05, TEAL);
        if (one === blue) panel(to, far, [0, own.long], [low, top - 0.1], 0.05, TEAL);
        if (detail === 2) continue;
        const count = Math.round(own.long / (detail ? 0.42 : 0.14));
        const thick = detail ? 0.02 : 0.011;
        for (let i = 1; i < count; i++) {
          const x = (own.long * i) / count;
          panel(to, near, [x - thick, x + thick], [low, top], 0, IRON);
          panel(to, far, [x - thick, x + thick], [low, top], 0, IRON);
        }
        for (const y of [low + 0.1, low + 1.75, top - 0.04])
          block(to, near, [0, own.long], [y - 0.02, y + 0.02], [-0.02, 0.02], IRON);
      }

      /** The corner of a roof that is pulled up, as on many houses here. */
      function raised(corner: Point, ring: Point[]) {
        const i = ring.indexOf(corner);
        const [before, after] = [ring.at(i - 1)!, ring[(i + 1) % ring.length]!];
        const to_ = (other: Point, metres: number): Point =>
          between(corner, other, metres / Math.hypot(other[0] - corner[0], other[1] - corner[1]));
        const square = (metres: number): Point[] => {
          const [a, b] = [to_(before, metres), to_(after, metres)];
          return [a, corner, b, [a[0] + b[0] - corner[0], a[1] + b[1] - corner[1]]];
        };
        prism(to, square(1.5), high.north - 0.02, high.north + 0.28, OCHRE, { over: square(0.8) });
        prism(to, square(0.8), high.north + 0.28, high.north + 0.85, OCHRE, { over: square(0.32) });
      }

      /** The flag of the country over the entrance. */
      function flag([x, y, z]: Place, isFar: boolean) {
        const top = y + 3;
        const pole: [number, number][] = [
          [0.035, y - 0.3],
          [0.03, top],
        ];
        turnedBody(to, [x, z], pole, isFar ? 3 : 6, POLE);
        // It hangs in a light wind from the west.
        const [w, h, parts] = [1.35, 0.9, isFar ? 2 : 6];
        const way: Point = [0.86, 0.51];
        const wave = (t: number) => 0.09 * Math.sin(t * 7) * t;
        const place = (t: number, up: number, side = 0): Place => {
          const by = wave(t) + side;
          const [px, pz] = [x + way[0] * w * t - way[1] * by, z + way[1] * w * t + way[0] * by];
          return [px, top - 0.05 - h + h * up - 0.12 * t, pz];
        };
        for (let i = 0; i < parts; i++) {
          const [t0, t1] = [i / parts, (i + 1) / parts];
          const paint = t0 < 0.499 ? GREEN : WHITE;
          to.quad([place(t0, 0), place(t1, 0), place(t1, 1), place(t0, 1)], paint);
          to.quad([place(t1, 0), place(t0, 0), place(t0, 1), place(t1, 1)], paint);
        }
        if (detail) return;
        // Crescent: between a larger and a smaller circle.
        const turn = (i: number) => 0.55 + (i / 8) * (2 * Math.PI - 1.1);
        const arc = (i: number, r: number, off: number): Point => [
          0.5 + (Math.cos(turn(i)) * r + off) / w,
          0.5 + (Math.sin(turn(i)) * r) / h,
        ];
        for (let i = 0; i < 8; i++)
          for (const side of [0.012, -0.012]) {
            const four = [
              arc(i, 0.23, 0),
              arc(i + 1, 0.23, 0),
              arc(i + 1, 0.18, 0.05),
              arc(i, 0.18, 0.05),
            ];
            const [a, b, c, d] = (side > 0 ? four : four.toReversed()).map(([t, up]) =>
              place(t, up, side),
            ) as [Place, Place, Place, Place];
            to.quad([a, b, c, d], RED);
          }
      }
    },
    barriers: [
      { ring: northRing, low: foot - 3, high: high.north },
      // The deep entrance stays open up to its door.
      { ring: southRing, low: foot - 3, high: high.south },
      ...[
        [PORCH.from, middle - GATE.wide / 2],
        [middle + GATE.wide / 2, PORCH.to],
      ].map(([u0, u1]) => ({
        ring: [p(u1!, 0), p(u1!, PORCH.out), p(u0!, PORCH.out), p(u0!, 0)],
        low: foot - 3,
        high: high.porch,
      })),
      ...pieces.map(({ a, b }) => ({
        ring: piecesOf([a, b], 0.3)[0]!,
        low: Math.min(land(...a), land(...b)) - 1,
        high: Math.max(land(...a), land(...b)) + 2.9,
      })),
    ],
    marks: [
      { at: front.at(s(long - 1), foot + 4, 0.1), about: 0 },
      { at: porch.at(wide / 2, foot + 6.6, 0.1), about: 1 },
      { at: [garden[5]![0], foot + 2, garden[5]![1]], about: 2 },
    ],
    views: [
      {
        eye: [-125, land(-125, 476) + 1.7, 476],
        to: [p(12)[0], foot + 6, p(12)[1]],
      },
    ],
  };
};

const between = (a: Point, b: Point, share: number): Point => [
  mix(a[0], b[0], share),
  mix(a[1], b[1], share),
];

interface Piece {
  a: Point;
  b: Point;
  solid: boolean;
}
const away = ({ a, b }: Piece, [x, z]: Point) =>
  Math.hypot((a[0] + b[0]) / 2 - x, (a[1] + b[1]) / 2 - z);

/** Panels and iron in turns along a line. Each of them is straight. */
function along(line: Point[], panel: number, iron: number): Piece[] {
  const fine = finer(line, 0.1);
  const pieces: Piece[] = [];
  let [from, solid, gone] = [fine[0]!, true, 0];
  fine.forEach((here, i) => {
    const before = fine[i - 1];
    if (!before) return;
    gone += Math.hypot(here[0] - before[0], here[1] - before[1]);
    const isLast = i === fine.length - 1;
    if (gone < (solid ? panel : iron) && !isLast) return;
    pieces.push({ a: from, b: here, solid });
    [from, solid, gone] = [here, !solid, 0];
  });
  return pieces;
}
