// The porch of the Kaf Hamouda mosque: an ochre frame around white arches on twisted columns, steps and feet of red tile,
// and a white balustrade with fluted tips over it. Measured in the photograph taken at night and in a film from the street.

import type { Floor } from "../../core/walk.ts";
import type { Barrier } from "../../core/walls.ts";
import type { Point } from "../../core/shapes.ts";
import { behind, mirrored, otherSide, spot } from "../shapes/building.ts";
import { colour, lighter, type Builder, type Paint, type Place } from "../shapes/builder.ts";
import { twisted } from "../shapes/joinery.ts";
import {
  block,
  circle,
  fill,
  prism,
  straight,
  turnedBody,
  wall,
  type Detail,
  type Face,
  type Opening,
} from "../shapes/masonry.ts";

const OCHRE: Paint = { colour: colour("#d9ab68"), layer: "render", worn: 0.1 };
const WHITE: Paint = { colour: colour("#ece6d6"), layer: "render" };
const TILE: Paint = { colour: colour("#8f5c4b"), layer: "tiles" };
const STEP: Paint = { colour: colour("#d8d0c0"), layer: "tiles" };
const GOLD: Paint = { colour: colour("#b8913f"), layer: "metal" };

/** Heights over its floor, and sizes in metres. */
const RISE = 0.17;
const TREAD = 0.32;
const PILLAR = 0.55;
const PLINTH = 0.48;
const SPRING = 2.05;
const BEAM = 4.05;
const RAIL = 4.4;
const THICK = 0.34;

export interface Porch {
  /** The wall it stands before, and the stretch along that wall. */
  face: Face;
  span: [number, number];
  deep: number;
  /** Height of its floor above the sea, three steps over the street. */
  floor: number;
}

/** Its three open sides: beside the road, and both ends. */
function sidesOf({ face, span: [s0, s1], deep, floor }: Porch) {
  const top = floor + BEAM;
  const base = () => floor;
  const p = (s: number, out: number) => spot(face, s, out);
  const [wide, narrow] = [s1 - s0, deep];
  const arch = (at: number, across: number): Opening => ({
    at,
    wide: across,
    low: floor - 1,
    high: floor + SPRING + across / 2,
    arch: across / 2,
    deep: THICK,
  });
  return [
    { side: straight(p(s0, deep), p(s1, deep), top, base), arch: arch(wide / 2, wide - 1.9) },
    { side: straight(p(s1, deep), p(s1, 0), top, base), arch: arch(narrow / 2 + 0.25, 1.6) },
    { side: straight(p(s0, 0), p(s0, deep), top, base), arch: arch(narrow / 2 - 0.25, 1.6) },
  ];
}

export function drawPorch(to: Builder, porch: Porch, detail: Detail) {
  const { face, span, deep, floor } = porch;
  const [s0, s1] = span;
  const p = (s: number, out: number) => spot(face, s, out);
  const inside: Paint = { ...WHITE, covered: true };

  // --- Floor and steps: on the road and at the northern end
  const steps = detail === 2 ? 1 : 3;
  for (let i = 0; i < steps; i++) {
    const out = i * TREAD;
    const y = floor - i * RISE;
    const ring = [
      p(s1 + out, 0),
      p(s0 - 0.05, 0),
      p(s0 - 0.05, deep + out),
      p(s1 + out, deep + out),
    ];
    prism(to, ring, floor - 1.2, y, STEP);
    if (detail === 0) {
      const edge = straight(p(s0 - 0.05, deep + out), p(s1 + out, deep + out), y, () => floor - 1);
      block(to, edge, [0, edge.long], [y - RISE, y - 0.03], [0, 0.012], TILE);
    }
  }

  // --- Its two outer corners
  for (const s of [s0, s1]) {
    const [a, b] = s === s0 ? [s, s + PILLAR] : [s - PILLAR, s];
    const ring = [p(a, deep), p(b, deep), p(b, deep - PILLAR), p(a, deep - PILLAR)];
    prism(to, ring, floor - 0.4, floor + BEAM, OCHRE, { lid: null });
    if (detail < 2) {
      const o = 0.03;
      const foot = [
        p(a - o, deep + o),
        p(b + o, deep + o),
        p(b + o, deep - PILLAR - o),
        p(a - o, deep - PILLAR - o),
      ];
      prism(to, foot, floor - 0.6, floor + PLINTH, TILE);
    }
  }

  // --- The arches
  for (const { side: edge, arch } of sidesOf(porch)) {
    // A little behind the ochre frame.
    const side = behind(edge, 0.05);
    // The wall begins above the columns: its foot lies half a metre over its lower edge.
    const over: Face = { ...side, foot: () => floor + SPRING + 0.5 };
    wall(to, over, [{ to: floor + BEAM, paint: WHITE }], [arch], detail);
    const inner: Face = { ...otherSide(side, THICK), foot: () => floor + SPRING + 0.5 };
    wall(
      to,
      inner,
      [{ to: floor + BEAM, paint: inside }],
      mirrored([arch], side.long).map((one) => ({ ...one, deep: 0 })),
      detail,
    );
    for (const way of [-1, 1]) {
      const s = arch.at + way * (arch.wide / 2 + 0.19);
      const [low, high] = [floor + PLINTH, floor + SPRING - 0.12];
      if (detail === 2) {
        block(to, side, [s - 0.15, s + 0.15], [floor, floor + SPRING], [-THICK, 0], WHITE);
        continue;
      }
      block(to, side, [s - 0.24, s + 0.24], [floor, floor + PLINTH], [-THICK - 0.06, 0.05], TILE);
      block(to, side, [s - 0.22, s + 0.22], [high, high + 0.13], [-THICK - 0.03, 0.03], WHITE);
      for (const [along, out] of [
        [-0.1, -0.07],
        [0.1, -0.07],
        [0, -0.26],
      ] as const)
        twisted(to, spot(side, s + along, out), [low, high], 0.095, WHITE, detail);
    }
  }
  const ceiling = [p(s0, 0), p(s1, 0), p(s1, deep), p(s0, deep)];
  to.level(ceiling.toReversed(), floor + BEAM - 0.02, inside, true);

  // --- The beam and the balustrade
  const o = 0.1;
  const slab = [p(s0 - o, 0), p(s0 - o, deep + o), p(s1 + o, deep + o), p(s1 + o, 0)];
  prism(to, slab, floor + BEAM, floor + RAIL, OCHRE);
  to.level(slab.toReversed(), floor + BEAM, OCHRE, true);
  for (const { side } of sidesOf(porch)) balustrade(to, side, floor + RAIL, detail);
  const tips: [Point, boolean][] = [
    [p(s0, deep), true],
    [p(s1, deep), true],
    [p((s0 * 2 + s1) / 3, deep), false],
    [p((s0 + s1 * 2) / 3, deep), false],
    [p(s1, deep / 2), false],
    [p(s0, deep / 2), false],
    [p(s1, 0.2), true],
    [p(s0, 0.2), true],
  ];
  for (const [at, fluted] of tips) tip(to, at, floor + RAIL + 0.78, fluted, detail);

  doors(to, porch, detail);
}

/** White posts with small round arches between them. */
function balustrade(to: Builder, side: Face, low: number, detail: Detail) {
  const [y0, y1] = [low + 0.1, low + 0.62];
  const line: [number, number] = [-0.02, side.long + 0.02];
  block(to, side, line, [low, y0], [-0.2, 0.04], OCHRE);
  block(to, side, line, [y1, low + 0.78], [-0.22, 0.06], OCHRE);
  if (detail === 2) return block(to, side, line, [y0, y1], [-0.14, -0.02], WHITE, []);
  const count = Math.round(side.long / 0.3);
  const each = side.long / count;
  const gaps = Array.from({ length: count }, (_, i): Opening => ({
    at: each * (i + 0.5),
    wide: each * 0.58,
    low: y0 - 1,
    high: y1 - 0.05,
    arch: each * 0.29,
    deep: 0.1,
  }));
  const face: Face = { ...behind(side, 0.03), foot: () => y0 + 0.5 };
  wall(to, face, [{ to: y1, paint: WHITE }], gaps, detail ? 1 : 0);
  const back: Face = { ...otherSide(side, 0.13), foot: () => y0 + 0.5 };
  const flat = mirrored(gaps, side.long).map((one) => ({ ...one, deep: 0 }));
  wall(to, back, [{ to: y1, paint: WHITE }], flat, detail ? 1 : 0);
}

/** What stands on the rail: fluted tips at the corners, small balls between them. */
function tip(to: Builder, at: Point, y: number, fluted: boolean, detail: Detail) {
  const line: [number, number][] = fluted
    ? [
        [0.24, y],
        [0.25, y + 0.12],
        [0.2, y + 0.34],
        [0.1, y + 0.5],
        [0, y + 0.52],
      ]
    : [
        [0.09, y],
        [0.15, y + 0.1],
        [0.13, y + 0.22],
        [0, y + 0.28],
      ];
  if (detail === 2 && !fluted) return;
  turnedBody(to, at, line, detail === 0 ? 10 : 5, OCHRE, { edges: fluted });
}

/** The doors behind the arches: metal the colour of gold, with rhombs on their panels. */
function doors(to: Builder, { face, span: [s0, s1], floor }: Porch, detail: Detail) {
  const middle = (s0 + s1) / 2;
  const [wide, high] = [2.5, 3.2];
  const box = (a: number, b: number, y0: number, y1: number, out: number, paint: Paint) =>
    block(to, face, [a, b], [floor + y0, floor + y1], [0, out], paint);
  const white: Paint = { ...WHITE, covered: true };
  box(s0, s1, 0, BEAM, 0.02, white);
  const gold: Paint = { ...GOLD, covered: true };
  box(middle - wide / 2, middle + wide / 2, 0, high, 0.05, gold);
  if (detail) return;
  const dark: Paint = { ...gold, colour: lighter(gold.colour, 0.55) };
  box(middle - 0.012, middle + 0.012, 0, high, 0.075, dark);
  const each = wide / 4;
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 4; j++) {
      const s = middle - wide / 2 + each * (i + 0.5);
      const y = floor + (high * (j + 0.5)) / 4;
      const [a, b] = [each * 0.42, high * 0.105];
      for (const [k, paint] of [
        [1, dark],
        [0.72, gold],
        [0.36, dark],
      ] as const) {
        const rhomb: Point[] = [
          [s - a * k, y],
          [s, y - b * k],
          [s + a * k, y],
          [s, y + b * k],
        ];
        fill(to, face, rhomb, paint, { out: 0.058 + (1 - k) * 0.02 });
      }
    }
}

/** What stands in the way, and the floor and the steps for walking. */
export function porchGround(porch: Porch): { barriers: Barrier[]; floors: Floor[] } {
  const { face, span, deep, floor } = porch;
  const [s0, s1] = span;
  const p = (s: number, out: number) => spot(face, s, out);
  const thin = (at: Point, radius: number): Barrier => ({
    ring: circle(at, radius, 6),
    low: floor - 1,
    high: floor + BEAM + 1,
  });
  const columns = sidesOf(porch).flatMap(({ side, arch }) =>
    [-1, 1].map((way) => thin(spot(side, arch.at + way * (arch.wide / 2 + 0.19), -0.15), 0.24)),
  );
  const slabs = [0, 1, 2].map((i): Floor => {
    const out = i * TREAD;
    const y = floor - i * RISE;
    const ring = [p(s0, 0), p(s0, deep + out), p(s1 + out, deep + out), p(s1 + out, 0)];
    return { ring, heights: ring.map(() => y) };
  });
  return {
    barriers: [
      ...columns,
      thin(p(s0 + 0.27, deep - 0.27), 0.33),
      thin(p(s1 - 0.27, deep - 0.27), 0.33),
    ],
    // The highest one first, because all of them reach up to the wall.
    floors: slabs,
  };
}

/** A point before its western arch, for views and signs. */
export const beforePorch = ({ face, span: [s0, s1], deep, floor }: Porch, out: number): Place =>
  face.at((s0 + s1) / 2, floor, deep + out);
