// The long wing of the new El Feth school: ten fields of four round arches on thin columns, an open gallery over them, and
// the class rooms behind. Measured in a photograph from the yard and in the panorama of 2018.

import type { Point } from "../../core/shapes.ts";
import type { Floor } from "../../core/walk.ts";
import type { Barrier } from "../../core/walls.ts";
import { behind, mirrored, otherSide, spot } from "../shapes/building.ts";
import { colour, type Builder, type Paint } from "../shapes/builder.ts";
import { bar } from "../shapes/joinery.ts";
import { front, mass, sideOfRing, type Hole } from "../shapes/mass.ts";
import {
  block,
  panel,
  prism,
  straight,
  turnedBody,
  wall,
  type Detail,
  type Face,
  type Opening,
} from "../shapes/masonry.ts";

const CREAM: Paint = { colour: colour("#e9dfbd"), layer: "render", worn: 0.08 };
const WHITE: Paint = { colour: colour("#f0ecdf"), layer: "render" };
const LINE: Paint = { colour: colour("#b9a07c"), layer: "render" };
const CAPITAL: Paint = { colour: colour("#cfa27c"), layer: "render" };
const FLOOR: Paint = { colour: colour("#c3b8a4"), layer: "worn", worn: 0.15 };
const ROOF: Paint = { colour: colour("#c8956a"), layer: "worn", worn: 0.25 };
const RIM: Paint = { colour: colour("#c08a62"), layer: "render", worn: 0.3 };
const BLUE: Paint = { colour: colour("#7f9aa0"), layer: "metal", covered: true };
const GREY: Paint = { colour: colour("#a9aca8"), layer: "metal" };
const BOARD: Paint = { colour: colour("#7c6a52"), layer: "wood", covered: true };
const PAPER: Paint = { colour: colour("#d9dcd8"), layer: "render", covered: true };
/** What an open arch looks like from far away. */
const SHADE: Paint = { colour: colour("#937f5f"), layer: "render" };
const DEEP_SHADE: Paint = { colour: colour("#6f6957"), layer: "render" };

/** Heights in metres over the yard. */
const STEP = 0.12;
const SPRING = 2.15;
const STRING = 3.85;
const LOWER = 3.55;
const UPPER = 3.95;
const BAND = 4.9;
const LINTEL = 7.5;
const CEILING = 7.7;
const TOP = 8.25;
const ROOMS = 9.5;
/** Metres along the wing: one field, a pillar between two of them, an arch, and an opening of the gallery. */
const FIELDS = 10;
const FIELD = 9.03;
const PILLAR = 0.44;
const ARCH = 1.92;
const THICK = 0.3;
const DEEP = 2.6;

export interface Wing {
  /** Its outline: north-west, north-east, south-east, south-west. */
  ring: Point[];
  yard: number;
  land: (x: number, z: number) => number;
}

const frontOf = ({ ring, yard }: Wing) => sideOfRing(ring, 1, yard + TOP, () => yard);

export function wing(site: Wing) {
  const { ring, yard, land } = site;
  const face = frontOf(site);
  const start = face.long - FIELDS * FIELD;
  const field = (k: number) => start + k * FIELD;
  const each = (FIELD - PILLAR) / 4;
  const arches = (k: number): Opening[] =>
    [0, 1, 2, 3].map((i) => ({
      at: field(k) + PILLAR / 2 + each * (i + 0.5),
      wide: ARCH,
      low: yard - 1,
      high: yard + SPRING + ARCH / 2,
      arch: ARCH / 2,
      deep: THICK,
      inner: WHITE,
    }));
  const half = (FIELD - 2 * PILLAR) / 2;
  const openings = (k: number): Opening[] =>
    [0, 1].map((i) => ({
      at: field(k) + PILLAR + half / 2 - PILLAR / 2 + i * (half + PILLAR),
      wide: half,
      low: yard + BAND,
      high: yard + LINTEL,
      deep: THICK,
    }));
  const inner = [spot(face, 0, -DEEP), spot(face, face.long, -DEEP)] as [Point, Point];
  const [northWest, , , southWest] = ring as [Point, Point, Point, Point];
  const back = behind(face, DEEP, yard + CEILING);

  function draw(to: Builder, detail: Detail) {
    // --- The class rooms: their front lies behind the gallery
    const rooms = [northWest, inner[0], inner[1], southWest];
    mass(
      to,
      land,
      {
        ring: rooms,
        floor: yard + ROOMS - 0.12,
        top: yard + ROOMS,
        wall: CREAM,
        roof: ROOF,
        skip: [1],
      },
      detail,
    );
    panel(to, back, [0, back.long], [yard + TOP - 0.02, yard + ROOMS], 0, RIM);
    const roof = [spot(face, 0, 0), spot(face, face.long, 0), inner[1], inner[0]];
    to.level(roof, yard + TOP, ROOF);

    if (detail === 2) {
      wall(to, face, [{ to: yard + TOP, paint: CREAM }], [], 2);
      for (let k = 0; k < FIELDS; k++) {
        for (const { at, wide, high } of arches(k))
          panel(to, face, [at - wide / 2, at + wide / 2], [yard, high - 0.2], 0.03, SHADE);
        for (const { at, wide, low, high } of openings(k))
          panel(to, face, [at - wide / 2, at + wide / 2], [low, high], 0.03, DEEP_SHADE);
      }
      const end = straight(ring[2]!, inner[1], yard + TOP, () => yard);
      return wall(to, end, [{ to: yard + TOP, paint: CREAM }], [], 2);
    }

    // --- Floors and ceilings of both galleries
    const slab = (y: number, paint: Paint, below: boolean, out = 0) => {
      const p = (s: number, o: number) => spot(face, s, o);
      const level = [p(start, out), p(face.long, out), p(face.long, -DEEP), p(start, -DEEP)];
      to.level(level, y, { ...paint, covered: out === 0 }, below);
    };
    slab(yard + STEP, FLOOR, false, 0.14);
    slab(yard + LOWER, CREAM, true);
    slab(yard + UPPER, FLOOR, false);
    slab(yard + CEILING, CREAM, true);
    block(to, face, [start, face.long], [yard - 0.2, yard + STEP], [0, 0.14], FLOOR, ["end"]);

    // The wall stands on its columns: it begins where the arches begin.
    const over: Face = { ...face, foot: () => yard + SPRING + 0.5 };
    const inside: Face = { ...otherSide(face, THICK), foot: () => yard + SPRING + 0.5 };
    const hidden: Paint = { ...CREAM, covered: true };
    if (start > 0.05) wall(to, face, [{ to: yard + TOP, paint: CREAM }], [], detail, [0, start]);
    for (let k = 0; k < FIELDS; k++) {
      const [s0, s1] = [field(k), field(k + 1)];
      const [below, above] = [arches(k), openings(k)];
      wall(to, over, [{ to: yard + TOP, paint: CREAM }], [...below, ...above], detail, [s0, s1]);
      const back = (list: Opening[]) =>
        mirrored(list, face.long).map((one) => ({ ...one, deep: 0 }));
      const span: [number, number] = [face.long - s1, face.long - s0];
      wall(to, inside, [{ to: yard + LOWER, paint: hidden }], back(below), detail, span);
      const upper: Face = { ...inside, foot: () => yard + UPPER + 0.5 };
      wall(to, upper, [{ to: yard + CEILING, paint: hidden }], back(above), detail, span);
      columns(to, face, below, yard, detail);
      rails(to, face, above, detail);
      drawClasses(to, classes(k), detail);
    }
    for (let k = 0; k <= FIELDS; k++) pillar(to, face, field(k), k === FIELDS, yard);
    block(
      to,
      face,
      [start, face.long + 0.05],
      [yard + STRING - 0.03, yard + STRING + 0.03],
      [0, 0.05],
      LINE,
    );
    block(
      to,
      face,
      [0, face.long + 0.08],
      [yard + TOP - 0.14, yard + TOP + 0.03],
      [-0.12, 0.08],
      CREAM,
    );

    // --- Its two ends: closed in the north, an arch in the south
    const [a, b] = [spot(face, start, -THICK), spot(face, start, -DEEP)];
    to.upright(a, b, yard, yard + CEILING, hidden);
    southEnd(
      to,
      straight(ring[2]!, inner[1], yard + TOP, () => yard),
      yard,
      detail,
    );
  }

  /** The wall of the class rooms behind one field. */
  function classes(k: number) {
    const at = (u: number) => field(k) + u;
    const door = (u: number, floor: number): Hole => ({
      kind: "door",
      paint: BLUE,
      at: at(u),
      wide: 1.05,
      low: yard + floor,
      high: yard + floor + 2.25,
      deep: 0.12,
    });
    const window = (u: number, floor: number, wide = 1.15): Hole => ({
      kind: "glazed",
      paint: BLUE,
      at: at(u),
      wide,
      low: yard + floor + 0.95,
      high: yard + floor + 2.3,
      deep: 0.14,
    });
    return {
      span: [at(0), at(FIELD)] as [number, number],
      boards: [1.25, 6.75].map(at),
      holes: [
        ...[door(2.4, STEP), door(5.55, STEP), window(3.9, STEP), window(7.95, STEP)],
        ...[door(0.95, UPPER), door(3.75, UPPER), window(6.8, UPPER, 1.3)],
      ],
    };
  }

  function drawClasses(
    to: Builder,
    { span, boards, holes }: ReturnType<typeof classes>,
    detail: Detail,
  ) {
    const plain: Paint = { ...CREAM, covered: true };
    front(to, back, [{ to: yard + CEILING, paint: plain }], holes, detail, span);
    if (detail) return;
    for (const s of boards) {
      const [low, high] = [yard + 1.25, yard + 2.15];
      block(to, back, [s - 0.6, s + 0.6], [low, high], [0, 0.05], BOARD);
      panel(to, back, [s - 0.53, s + 0.53], [low + 0.07, high - 0.07], 0.056, PAPER);
    }
  }

  const p = (s: number, out: number) => spot(face, s, out);
  const post = (at: Point, r: number): Barrier => ({
    ring: [
      [at[0] - r, at[1] - r],
      [at[0] + r, at[1] - r],
      [at[0] + r, at[1] + r],
      [at[0] - r, at[1] + r],
    ],
    low: yard - 1,
    high: yard + 3,
  });
  const barriers: Barrier[] = [
    { ring: [northWest, inner[0], inner[1], southWest], low: yard - 4, high: yard + ROOMS },
    ...Array.from({ length: FIELDS + 1 }, (_, k) =>
      post(p(Math.min(field(k), face.long - 0.2), -0.15), 0.24),
    ),
    ...Array.from({ length: FIELDS }, (_, k) =>
      arches(k)
        .slice(1)
        .map(({ at }) => post(p(at - each / 2, -0.15), 0.12)),
    ).flat(),
  ];
  const gallery = [p(start, 0.14), p(face.long, 0.14), p(face.long, -DEEP), p(start, -DEEP)];
  const floors: Floor[] = [{ ring: gallery, heights: gallery.map(() => yard + STEP) }];
  return { draw, barriers, floors, face, start };
}

/** The thin white columns between the arches of one field, and the capitals beside its pillars. */
function columns(to: Builder, face: Face, arches: Opening[], yard: number, detail: Detail) {
  const middle = -THICK / 2;
  const parts = detail === 0 ? 10 : 5;
  arches.forEach((one, i) => {
    const s = one.at - one.wide / 2;
    const next = arches[i - 1];
    const at = next ? (s + next.at + next.wide / 2) / 2 : s - 0.02;
    if (next) {
      const spotted = spot(face, at, middle);
      turnedBody(
        to,
        spotted,
        [
          [0.1, yard + STEP],
          [0.09, yard + SPRING - 0.2],
        ],
        parts,
        WHITE,
      );
      square(to, face, at, 0.17, [yard + STEP - 0.02, yard + STEP + 0.14], WHITE);
    }
    if (detail === 0 && next) {
      const spotted = spot(face, at, middle);
      const line: [number, number][] = [
        [0.1, yard + SPRING - 0.24],
        [0.17, yard + SPRING - 0.09],
      ];
      turnedBody(to, spotted, line, 8, CAPITAL);
    }
    if (next) square(to, face, at, 0.19, [yard + SPRING - 0.1, yard + SPRING], CAPITAL);
  });
  // Half a capital on each pillar.
  const [first, last] = [arches[0]!, arches.at(-1)!];
  for (const [a, b] of [
    [first.at - first.wide / 2 - 0.12, first.at - first.wide / 2 + 0.05],
    [last.at + last.wide / 2 - 0.05, last.at + last.wide / 2 + 0.12],
  ] as const)
    block(to, face, [a, b], [yard + SPRING - 0.2, yard + SPRING], [-THICK - 0.03, 0.03], CAPITAL);
}

function square(
  to: Builder,
  face: Face,
  s: number,
  half: number,
  [low, high]: [number, number],
  paint: Paint,
) {
  const middle = -THICK / 2;
  const ring = [
    spot(face, s - half, middle - half),
    spot(face, s + half, middle - half),
    spot(face, s + half, middle + half),
    spot(face, s - half, middle + half),
  ].toReversed();
  prism(to, ring, low, high, paint);
  to.level(ring.toReversed(), low, paint, true);
}

/** A flat pillar between two fields, from the yard up to the roof. */
function pillar(to: Builder, face: Face, s: number, isLast: boolean, yard: number) {
  const [a, b] = isLast ? [s - PILLAR, s + 0.06] : [s - PILLAR / 2, s + PILLAR / 2];
  block(to, face, [a, b], [yard - 0.3, yard + TOP], [-THICK, 0.06], CREAM);
  const back = otherSide(face, THICK);
  panel(to, back, [face.long - b, face.long - a], [yard, yard + CEILING], 0.005, {
    ...CREAM,
    covered: true,
  });
}

/** The light railing on the band of the gallery. */
function rails(to: Builder, face: Face, openings: Opening[], detail: Detail) {
  for (const { at, wide, low } of openings) {
    const [s0, s1] = [at - wide / 2, at + wide / 2];
    const out = -THICK / 2;
    for (const y of detail ? [0.42] : [0.08, 0.42])
      bar(to, face.at(s0, low + y, out), face.at(s1, low + y, out), 0.045, GREY);
    if (detail) continue;
    const count = Math.round(wide / 0.42);
    for (let i = 1; i < count; i++) {
      const s = s0 + (wide * i) / count;
      bar(to, face.at(s, low, out), face.at(s, low + 0.42, out), 0.03, GREY);
    }
  }
}

/** The southern end of both galleries: one arch below, an opening with a railing above. */
function southEnd(to: Builder, end: Face, yard: number, detail: Detail) {
  const arch: Opening = {
    at: 1.4,
    wide: 1.75,
    low: yard - 1,
    high: yard + SPRING + 0.875,
    arch: 0.875,
    deep: THICK,
    inner: WHITE,
  };
  const over: Opening = {
    at: 1.45,
    wide: 1.9,
    low: yard + BAND,
    high: yard + LINTEL,
    deep: THICK,
  };
  wall(to, end, [{ to: yard + TOP, paint: CREAM }], [arch, over], detail);
  const inside = otherSide(end, THICK);
  const flat = mirrored([arch, over], end.long).map((one) => ({ ...one, deep: 0 }));
  wall(to, inside, [{ to: yard + TOP - 0.3, paint: { ...CREAM, covered: true } }], flat, detail);
  rails(to, end, [over], detail);
  const line: [number, number] = [yard + STRING - 0.03, yard + STRING + 0.03];
  block(to, end, [0, end.long], line, [0, 0.05], LINE);
  for (const s of [arch.at - arch.wide / 2, arch.at + arch.wide / 2])
    block(
      to,
      end,
      [s - 0.12, s + 0.05],
      [yard + SPRING - 0.2, yard + SPRING],
      [-THICK - 0.03, 0.03],
      CAPITAL,
    );
}
