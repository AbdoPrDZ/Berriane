// The porch of the Taqeblit mosque: ochre corners around white panels with wide round arches, half columns with green
// capitals, green inside, a wooden door, and a scalloped white edge on its roof. Measured in the photograph of the street.

import type { Floor } from "../../core/walk.ts";
import type { Barrier } from "../../core/walls.ts";
import type { Point } from "../../core/shapes.ts";
import { mirrored, otherSide, spot } from "../shapes/building.ts";
import { colour, type Builder, type Paint, type Place } from "../shapes/builder.ts";
import { door, railing } from "../shapes/joinery.ts";
import {
  block,
  fill,
  panel,
  prism,
  shapeOf,
  straight,
  turnedBody,
  wall,
  type Detail,
  type Face,
  type Opening,
} from "../shapes/masonry.ts";
import { OCHRE } from "./taqeblit-paints.ts";

const WHITE: Paint = { colour: colour("#e9e4d8"), layer: "render" };
const GREEN: Paint = { colour: colour("#5fa58c"), layer: "render" };
const TILE: Paint = { colour: colour("#f1eee6"), layer: "tiles" };
const STONE: Paint = { colour: colour("#d9c9ab"), layer: "tiles" };
const WOOD: Paint = { colour: colour("#9a5a2e"), layer: "wood", covered: true };
const DARK: Paint = { colour: colour("#2b2a25"), layer: "render", covered: true };
const RAIL: Paint = { colour: colour("#6b4a35"), layer: "metal" };

/** Heights over its floor, and sizes in metres. */
const PILLAR = 0.65;
const PIER = 0.65;
const SPRING = 3.5;
const PANEL = 5.55;
const BEAM = 6.15;
const CROWN = 6.6;
const THICK = 0.4;
const RISE = 0.16;
const TREAD = 0.32;
const RAMP = 3.4;

export interface Porch {
  /** The wall it stands before, and the stretch along that wall. */
  face: Face;
  span: [number, number];
  deep: number;
  /** Height of its floor above the sea. */
  floor: number;
  land: (x: number, z: number) => number;
}

/** Its three open sides with their arches: the ends in the north and the south, and the front on the street. */
function sidesOf({ face, span: [s0, s1], deep, floor }: Porch) {
  const [top, base] = [floor + BEAM, () => floor];
  const p = (s: number, out: number) => spot(face, s, out);
  const arch = (at: number, wide: number): Opening => ({
    at,
    wide,
    low: floor - 1,
    high: floor + SPRING + wide / 2,
    arch: wide / 2,
    deep: THICK,
  });
  const [wide, inner] = [s1 - s0, deep - PILLAR - PIER - 0.75];
  const near = PILLAR + PIER + inner / 2;
  return [
    {
      side: straight(p(s0, deep), p(s1, deep), top, base),
      arch: arch(wide / 2, wide - 2 * PILLAR - 0.8),
      panel: [PILLAR, wide - PILLAR],
    },
    {
      side: straight(p(s1, deep), p(s1, 0), top, base),
      arch: arch(near, inner),
      panel: [PILLAR, deep],
    },
    {
      side: straight(p(s0, 0), p(s0, deep), top, base),
      arch: arch(deep - near, inner),
      panel: [0, deep - PILLAR],
    },
  ] as { side: Face; arch: Opening; panel: [number, number] }[];
}

export function drawPorch(to: Builder, porch: Porch, detail: Detail) {
  const { face, span, deep, floor } = porch;
  const [s0, s1] = span;
  const p = (s: number, out: number) => spot(face, s, out);
  steps(to, porch, detail);

  // --- The arches: a white panel a little behind the ochre around it
  for (const { side, arch, panel: white } of sidesOf(porch)) {
    // The wall begins above the columns: its foot lies half a metre over its lower edge.
    const over: Face = { ...side, foot: () => floor + SPRING + 0.5 };
    wall(
      to,
      over,
      [
        { to: floor + PANEL, paint: WHITE },
        { to: floor + BEAM, paint: OCHRE },
      ],
      [arch],
      detail,
      white,
    );
    const inside: Face = { ...otherSide(side, THICK), foot: () => floor + SPRING + 0.5 };
    wall(
      to,
      inside,
      [{ to: floor + PANEL, paint: { ...WHITE, covered: true } }],
      mirrored([arch], side.long).map((one) => ({ ...one, deep: 0 })),
      detail,
    );
    // What carries the arch on both sides.
    for (const way of [-1, 1]) {
      const edge = arch.at + (way * arch.wide) / 2;
      const end = way < 0 ? white[0] : white[1];
      const [a, b] = way < 0 ? [end, edge] : [edge, end];
      const open = way < 0 ? "end" : "start";
      block(to, side, [a, b], [floor - 0.3, floor + SPRING], [-THICK, 0], WHITE, [open]);
      const inside = otherSide(side, THICK);
      panel(to, inside, [side.long - b, side.long - a], [floor, floor + SPRING], 0, WHITE);
      if (detail === 2) continue;
      const [ax, az] = spot(side, edge, -THICK / 2);
      const shaft: [number, number][] = [
        [0.2, floor],
        [0.2, floor + 0.16],
        [0.15, floor + 0.2],
        [0.15, floor + SPRING - 0.62],
      ];
      turnedBody(to, [ax, az], shaft, detail === 0 ? 10 : 5, WHITE);
      const cap: [number, number][] = [
        [0.16, floor + SPRING - 0.62],
        [0.2, floor + SPRING - 0.4],
        [0.29, floor + SPRING - 0.18],
      ];
      turnedBody(to, [ax, az], cap, detail === 0 ? 10 : 5, GREEN);
      const slab = [
        spot(side, edge - 0.31, -THICK / 2 - 0.31),
        spot(side, edge + 0.31, -THICK / 2 - 0.31),
        spot(side, edge + 0.31, -THICK / 2 + 0.31),
        spot(side, edge - 0.31, -THICK / 2 + 0.31),
      ].toReversed();
      prism(to, slab, floor + SPRING - 0.18, floor + SPRING - 0.02, GREEN);
      to.level(slab.toReversed(), floor + SPRING - 0.18, GREEN, true);
    }
  }

  // --- The two ochre corners stand out a little
  const o = 0.05;
  for (const [a, b] of [
    [s0 - o, s0 + PILLAR],
    [s1 - PILLAR, s1 + o],
  ] as const) {
    const ring = [p(a, deep + o), p(b, deep + o), p(b, deep - PILLAR), p(a, deep - PILLAR)];
    prism(to, ring, floor - 0.6, floor + BEAM, OCHRE, { lid: null });
  }

  // --- Under the roof: green down to the height of the capitals
  const green: Paint = { ...GREEN, covered: true };
  const ceiling = [p(s0, 0), p(s1, 0), p(s1, deep), p(s0, deep)];
  to.level(ceiling.toReversed(), floor + PANEL, green, true);
  entrance(to, porch, green, detail);

  // --- The roof with its scalloped edge
  const e = 0.12;
  const slab = [p(s0 - e, 0), p(s1 + e, 0), p(s1 + e, deep + e), p(s0 - e, deep + e)].toReversed();
  prism(to, slab, floor + BEAM, floor + BEAM + 0.12, TILE);
  to.level(slab.toReversed(), floor + BEAM, TILE, true);
  for (const { side } of sidesOf(porch)) scallops(to, side, floor + BEAM + 0.12, detail);
}

/** A row of white tiles with round heads, leaning a little outwards. */
function scallops(to: Builder, side: Face, low: number, detail: Detail) {
  const high = low + CROWN - BEAM - 0.12;
  if (detail) return block(to, side, [0, side.long], [low, high], [-0.05, 0.05], TILE);
  const count = Math.round(side.long / 0.26);
  const each = side.long / count;
  for (let i = 0; i < count; i++) {
    const one: Opening = {
      at: each * (i + 0.5),
      wide: each * 0.92,
      low,
      high,
      arch: each * 0.46,
    };
    const shape = shapeOf(one, 1);
    fill(to, side, shape, TILE, { out: 0.06 });
    const back = otherSide(side, -0.02);
    fill(to, back, shape.map(([s, y]): Point => [side.long - s, y]).toReversed(), TILE);
  }
}

/** The wall behind the porch: white, an arch in green over the door, and the door of wood. */
function entrance(
  to: Builder,
  { face, span: [s0, s1], floor }: Porch,
  green: Paint,
  detail: Detail,
) {
  const middle = (s0 + s1) / 2;
  const white: Paint = { ...WHITE, covered: true };
  panel(to, face, [s0, s1], [floor, floor + PANEL], 0.02, white);
  const arch: Opening = { at: middle, wide: 3.1, low: floor, high: floor + 5, arch: 1.55 };
  fill(to, face, shapeOf(arch, detail), green, { out: 0.04 });
  const [wide, high] = [2.7, 3];
  panel(
    to,
    face,
    [middle - wide / 2, middle + wide / 2],
    [floor + high, floor + high + 0.8],
    0.06,
    DARK,
  );
  if (detail === 2)
    return panel(
      to,
      face,
      [middle - wide / 2, middle + wide / 2],
      [floor, floor + high],
      0.06,
      WOOD,
    );
  const leaf: Opening = { at: middle, wide, low: floor, high: floor + high, deep: -0.07 };
  door(to, face, leaf, WOOD, detail, { leaves: 2, boards: false });
  if (detail) return;
  // Four fields on each leaf.
  const field: Paint = { ...WOOD, colour: colour("#b06c3a") };
  for (const way of [-1, 1])
    for (const [low, tall] of [
      [0.25, 0.85],
      [1.25, 1.45],
    ] as const)
      for (const at of [0.38, 0.95]) {
        const s = middle + way * at;
        block(
          to,
          face,
          [s - 0.22, s + 0.22],
          [floor + low, floor + low + tall],
          [0.07, 0.1],
          field,
        );
      }
}

/** Where the floor of the porch ends: it is wider than the porch in the north, for the ramp. */
const PLATFORM = { north: 1.5, out: 0.35, south: 0.25 };

function levels(porch: Porch) {
  const { face, span, deep, floor, land } = porch;
  const [a, b] = [span[0] - PLATFORM.north, span[1] + PLATFORM.south];
  const out = deep + PLATFORM.out;
  const p = (s: number, o: number) => spot(face, s, o);
  const street = Math.min(land(...p(a, out + 1)), land(...p(b, out + 1)));
  const count = Math.max(1, Math.min(5, Math.round((floor - street) / RISE)));
  return { a, b, out, p, count };
}

function steps(to: Builder, porch: Porch, detail: Detail) {
  const { floor, land } = porch;
  const { a, b, out, p, count } = levels(porch);
  for (let i = 0; i < (detail === 2 ? 1 : count); i++) {
    const o = out + i * TREAD;
    const ring = [p(a, 0), p(b, 0), p(b, o), p(a, o)].toReversed();
    prism(to, ring, floor - 1.6, floor - i * RISE, STONE);
  }
  const at = (s: number, o: number, y: number): Place => {
    const [x, z] = p(s, o);
    return [x, y, z];
  };
  // --- The ramp in the north, along the wall of its outer edge
  const end = land(...p(a - RAMP, out - 0.8)) + 0.03;
  const [r0, r1] = [out - 1.6, out];
  to.quad(
    [at(a - RAMP, r1, end), at(a - RAMP, r0, end), at(a, r0, floor), at(a, r1, floor)],
    STONE,
  );
  for (const [o, flip] of [
    [r1, false],
    [r0, true],
  ] as const) {
    const corners = [
      at(a, o, floor - 1.2),
      at(a, o, floor),
      at(a - RAMP, o, end),
      at(a - RAMP, o, end - 1.2),
    ] as [Place, Place, Place, Place];
    to.quad(flip ? (corners.toReversed() as typeof corners) : corners, STONE);
  }
  if (detail === 2) return;
  railing(to, [at(a, r1 - 0.08, floor), at(a - RAMP, r1 - 0.08, end)], 0.9, RAIL, detail);
  const [low, foot] = [floor - count * RISE, out + (count - 1) * TREAD];
  for (const s of [a + 0.1, (a + b) / 2, b - 0.1])
    railing(to, [at(s, out - 0.1, floor), at(s, foot + 0.25, low)], 0.9, RAIL, detail);
}

export function porchGround(porch: Porch): { barriers: Barrier[]; floors: Floor[] } {
  const { span, deep, floor, land } = porch;
  const [s0, s1] = span;
  const { a, b, out, p, count } = levels(porch);
  const box = (sa: number, sb: number, oa: number, ob: number): Barrier => ({
    ring: [p(sa, oa), p(sb, oa), p(sb, ob), p(sa, ob)].toReversed(),
    low: floor - 1,
    high: floor + BEAM,
  });
  const post = PILLAR + PIER;
  const slabs = Array.from({ length: count }, (_, i): Floor => {
    const ring = [p(a, 0), p(a, out + i * TREAD), p(b, out + i * TREAD), p(b, 0)];
    return { ring, heights: ring.map(() => floor - i * RISE) };
  });
  const end = land(...p(a - RAMP, out - 0.8)) + 0.03;
  const ramp = [p(a, out - 1.6), p(a, out), p(a - RAMP, out), p(a - RAMP, out - 1.6)];
  return {
    barriers: [
      box(s0, s0 + PILLAR + 0.3, deep - PILLAR, deep),
      box(s1 - PILLAR - 0.3, s1, deep - PILLAR, deep),
      box(s0, s0 + THICK, deep - post, deep - PILLAR),
      box(s1 - THICK, s1, deep - post, deep - PILLAR),
      box(s0, s0 + THICK, 0, 0.75),
      box(s1 - THICK, s1, 0, 0.75),
    ],
    floors: [...slabs, { ring: ramp, heights: [floor, floor, end, end] }],
  };
}

/** A point before its front, for views and signs. */
export const beforePorch = (
  { face, span: [s0, s1], deep, floor }: Porch,
  out: number,
  up = 0,
): Place => face.at((s0 + s1) / 2, floor + up, deep + out);
