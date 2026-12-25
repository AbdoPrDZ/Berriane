// The Imam El Boukhari mosque on the main avenue: two houses, a white gate with a wall under climbing plants, a corner
// building with the name, and behind them the hall under one large roof.
//
// The fronts on the avenue were seen in films, the outline comes from the aerial view. The other sides carry a few plain
// windows, as no picture shows them. The place of a wide arch in the film is not known, so it is not built.

import type { Point } from "../../core/shapes.ts";
import type { Barrier } from "../../core/walls.ts";
import { behind, laid, spot } from "../shapes/building.ts";
import { climber } from "../shapes/climber.ts";
import { colour, type Builder, type Paint } from "../shapes/builder.ts";
import { front, mass, sideOfRing, type Hole } from "../shapes/mass.ts";
import { block, fill, panel, type Detail, type Face } from "../shapes/masonry.ts";
import { rooms, type Rooms } from "../shapes/rooms.ts";
import type { Make } from "./landmark.ts";

const BROWN: Paint = { colour: colour("#b98662"), layer: "render", worn: 0.25 };
const OCHRE: Paint = { colour: colour("#d9ae72"), layer: "render", worn: 0.15 };
const TERRACOTTA: Paint = { colour: colour("#c17b55"), layer: "render", worn: 0.2 };
const PINK: Paint = { colour: colour("#b98a78"), layer: "render", worn: 0.2 };
const SAND: Paint = { colour: colour("#dcc6a0"), layer: "render", worn: 0.2 };
const WHITE: Paint = { colour: colour("#ece8de"), layer: "render" };
const ROOF: Paint = { colour: colour("#efe4cc"), layer: "worn", worn: 0.12 };
const BROWN_ROOF: Paint = { colour: colour("#bd946f"), layer: "worn", worn: 0.3 };
const IRON: Paint = { colour: colour("#4a4038"), layer: "metal" };
const FRAME: Paint = { colour: colour("#7f756a"), layer: "metal" };
const DOOR: Paint = { colour: colour("#6b4c37"), layer: "wood" };
const SIGN: Paint = { colour: colour("#9c2f2c"), layer: "metal" };
const BOARD: Paint = { colour: colour("#2a2421"), layer: "metal" };
const GOLD: Paint = { colour: colour("#c79a3f"), layer: "metal" };
const GLASS: Paint = { colour: colour("#9db4ae"), layer: "tiles" };
const ROUGH: Paint = { colour: colour("#8b6a52"), layer: "stone" };
const PAVING: Paint = { colour: colour("#cbbfa8"), layer: "tiles" };

const HIGH = { hall: 8.5, north: 7.6, middle: 7, corner: 4.6, wall: 4 };
/** Metres along the front of the entrance court, from its southern end: where the gate begins. */
const GATE = 4.6;

export const boukhari: Make = (ground, sites) => {
  const land = (x: number, z: number) => ground.at(x, z);
  const [hall = [], north = [], middle = [], court = [], corner = []] = sites[
    "boukhari-mosque"
  ]!.map(({ shape }) => shape[0]!);
  const floorOf = (ring: Point[]) => Math.max(...ring.map((p) => land(...p))) + 0.1;
  const street = land(...court[3]!);
  const top = {
    hall: floorOf(hall) + HIGH.hall - 1.5,
    north: land(...north[3]!) + HIGH.north,
    middle: land(...middle[3]!) + HIGH.middle,
    corner: street + HIGH.corner,
  };
  const plain: Omit<Rooms, "count"> = {
    wide: 0.95,
    sill: 1.2,
    high: 2.4,
    kind: "barred",
    paint: FRAME,
    door: { wide: 1.15, high: 2.3, paint: DOOR },
  };

  // --- The house in the middle: twin windows with round heads in white frames
  const west = sideOfRing(middle, 3, top.middle, land);
  const up = (y: number) => land(...middle[3]!) + y;
  const twins = [0.18, 0.5, 0.82].flatMap((share) =>
    [-0.62, 0.62].map((off): Hole => ({
      kind: "glazed",
      paint: FRAME,
      at: west.long * share + off,
      wide: 0.85,
      low: up(4.1),
      high: up(5.75),
      arch: 0.425,
      deep: 0.18,
      inner: WHITE,
    })),
  );
  const below: Hole[] = rooms(west, [up(0)], { ...plain, count: 5, doors: [1] });
  const northWest = sideOfRing(north, 3, top.north, land);
  const base = land(...north[3]!);
  const northHoles = rooms(northWest, [base, base + 3.6], { ...plain, count: 4, doors: [2] });
  const northSide = rooms(sideOfRing(north, 0, top.north, land), [base + 1.6, base + 4.2], {
    ...plain,
    count: 5,
  });

  // --- Gate and wall of the entrance court
  const line = sideOfRing(court, 3, street + HIGH.wall, land);
  const gate = behind(line, 0.9, street + HIGH.wall);
  const arch: Hole = {
    kind: "barred",
    paint: IRON,
    at: (GATE + line.long) / 2 - 0.1,
    wide: 2.3,
    low: street - 0.2,
    high: street + 2.85,
    arch: 1.15,
    deep: 0.3,
  };
  const plant = {
    outline: [
      [0.1, street - 0.2],
      [GATE - 0.5, street - 0.2],
      [GATE + 0.2, street + 2.2],
      [GATE - 0.2, street + 4.3],
      [2.4, street + 5],
      [0.2, street + 4.5],
    ] as Point[],
    thick: 0.75,
    flowers: 0.13,
  };

  // --- The corner building with the name
  const name = sideOfRing(corner, 4, top.corner, land);
  const south = sideOfRing(corner, 3, top.corner, land);

  // --- The hall: small windows high up, on the sides that stand free
  const small: Omit<Rooms, "count"> = { ...plain, wide: 1.1, sill: 4.2, high: 5.1, kind: "glazed" };
  const hallFloor = top.hall - HIGH.hall;
  const hallSide = (i: number, count: number) =>
    rooms(sideOfRing(hall, i, top.hall, land), [hallFloor], { ...small, count });

  const wallOf = (ring: Point[], high: number): Barrier => ({ ring, low: street - 4, high });
  const gatePost = (s0: number, s1: number): Barrier => ({
    ring: [spot(line, s0, 0), spot(line, s1, 0), spot(line, s1, -1.2), spot(line, s0, -1.2)],
    low: street - 2,
    high: street + HIGH.wall,
  });

  return {
    draw(to, detail) {
      mass(
        to,
        land,
        {
          ring: hall,
          floor: top.hall - 0.5,
          top: top.hall,
          wall: SAND,
          roof: ROOF,
          holes: { 0: hallSide(0, 3), 1: hallSide(1, 9), 3: hallSide(3, 6) },
        },
        detail,
      );
      mass(
        to,
        land,
        {
          ring: north,
          floor: top.north - 0.6,
          top: top.north,
          wall: BROWN,
          roof: BROWN_ROOF,
          holes: { 0: northSide, 3: northHoles },
        },
        detail,
      );
      mass(
        to,
        land,
        {
          ring: middle,
          floor: top.middle - 0.5,
          top: top.middle,
          wall: TERRACOTTA,
          roof: ROOF,
          skip: [3],
        },
        detail,
      );
      const bands = [
        { to: (s: number) => west.foot(s) + 1.2, paint: WHITE },
        { to: top.middle, paint: OCHRE },
      ];
      front(to, west, bands, [...twins, ...below], detail);
      frames(to, west, twins, detail);

      entrance(to, line, gate, arch, street, detail);
      climber(to, line, plant, detail);
      if (detail < 2) laid(to, court, land, PAVING);

      mass(
        to,
        land,
        { ring: corner, floor: top.corner - 0.4, top: top.corner, wall: PINK, roof: BROWN_ROOF },
        detail,
      );
      nameBoard(to, name, street, detail);
      if (detail < 2)
        block(to, south, [0, south.long], [top.corner - 0.3, top.corner], [0, 0.08], ROUGH);
    },
    barriers: [
      wallOf(hall, top.hall),
      wallOf(north, top.north),
      wallOf(middle, top.middle),
      wallOf(corner, top.corner),
      gatePost(0, arch.at - 1.15),
      gatePost(arch.at + 1.15, line.long),
      // The iron gate is closed.
      gatePost(arch.at - 1.15, arch.at + 1.15),
    ],
    boards: [
      {
        page: { kind: "name", text: "مسجد الإمام البخاري" },
        // For somebody who reads it, a wall runs to the left.
        corners: [
          name.at(name.long / 2 + 2.6, street + 3.15, 0.074),
          name.at(name.long / 2 - 2.6, street + 3.15, 0.074),
          name.at(name.long / 2 + 2.6, street + 3.7, 0.074),
        ],
      },
    ],
    marks: [
      { at: sideOfRing(hall, 1, top.hall, land).at(20, hallFloor + 3, 0.15), about: 0 },
      { at: line.at(GATE + 1, street + 4.8, 0.4), about: 1 },
      { at: [(hall[0]![0] + hall[4]![0]) / 2 + 6, top.hall + 1.2, 366], about: 2 },
    ],
    views: [
      { eye: line.at(5, street + 1.7, 13), to: line.at(5, street + 2.7, 0) },
      { eye: [8, street + 20, 410], to: [58, street + 3, 372] },
    ],
  };
};

/** White frames around twin windows. */
function frames(to: Builder, face: Face, twins: Hole[], detail: Detail) {
  if (detail === 2) return;
  for (let i = 0; i < twins.length; i += 2) {
    const [a, b] = [twins[i]!, twins[i + 1]!];
    const [s0, s1] = [a.at - a.wide / 2 - 0.16, b.at + b.wide / 2 + 0.16];
    const [y0, y1] = [a.low, a.high + 0.18];
    block(to, face, [s0, s1], [y0 - 0.14, y0], [0, 0.07], WHITE);
    for (const [left, right] of [
      [s0, s0 + 0.16],
      [a.at + a.wide / 2, b.at - b.wide / 2],
      [s1 - 0.16, s1],
    ] as const)
      panel(to, face, [left, right], [y0, y1], 0.025, WHITE);
    // Over each head: a white field with the round cut out.
    for (const one of [a, b]) {
      const half = one.wide / 2;
      const spring = one.high - half;
      const round = Array.from({ length: 9 }, (_, k): Point => {
        const t = (Math.PI * k) / 8;
        return [one.at + Math.cos(t) * half, spring + Math.sin(t) * half];
      });
      const field: Point[] = [[one.at + half, y1], [one.at - half, y1], ...round.toReversed()];
      fill(to, face, field, WHITE, { out: 0.025 });
    }
  }
}

/** The white gate, a little behind the line of the wall, and the wall itself. */
function entrance(to: Builder, line: Face, gate: Face, arch: Hole, street: number, detail: Detail) {
  const high = street + HIGH.wall;
  block(to, line, [0, GATE], [street - 1, high], [-0.35, 0], WHITE);
  const back: Face = gate;
  front(to, back, [{ to: high - 0.35, paint: WHITE }], [arch], detail, [GATE, line.long]);
  // The side of the recess, and a lattice over the arch.
  const [a, b] = [spot(line, GATE, 0), spot(line, GATE, -0.9)];
  to.upright(a, b, street - 1, high, WHITE);
  to.upright(b, a, street - 1, high, WHITE);
  const span: [number, number] = [GATE + 0.1, line.long];
  if (detail === 2) return panel(to, back, span, [high - 0.35, high + 0.55], 0, WHITE);
  const each = 0.3;
  const count = Math.floor((span[1] - span[0]) / each);
  for (let i = 0; i <= count; i++) {
    const s = span[0] + i * each;
    block(to, back, [s - 0.035, s + 0.035], [high - 0.35, high + 0.5], [-0.12, -0.04], WHITE);
  }
  for (const y of [high - 0.35, high - 0.07, high + 0.21, high + 0.45])
    block(to, back, span, [y, y + 0.07], [-0.13, -0.03], WHITE);
  // The red sign over the gate.
  const at = arch.at;
  block(to, back, [at - 1.55, at + 1.55], [high + 0.62, high + 1.12], [-0.08, 0], SIGN);
  for (const s of [at - 1.4, at + 1.4])
    block(to, back, [s - 0.03, s + 0.03], [high + 0.4, high + 0.65], [-0.07, -0.03], IRON);
  if (detail === 0)
    panel(to, back, [at - 1.45, at + 1.45], [high + 0.7, high + 1.04], 0.004, {
      ...SIGN,
      colour: colour("#8c2725"),
    });
}

/** The dark board for the name, and under it a long window of glass blocks in a rough frame. */
function nameBoard(to: Builder, face: Face, street: number, detail: Detail) {
  const middle = face.long / 2;
  const board: [number, number] = [middle - 2.7, middle + 2.7];
  const [low, high] = [street + 3.05, street + 3.8];
  if (detail === 2) return panel(to, face, board, [low, high], 0.04, BOARD);
  block(to, face, board, [low, high], [0, 0.07], BOARD);
  for (const y of [low + 0.05, high - 0.08])
    panel(to, face, [board[0] + 0.06, board[1] - 0.06], [y, y + 0.03], 0.075, GOLD);
  const [s0, s1, y0, y1] = [middle - 2.2, middle + 2.2, street + 1.45, street + 2.4];
  panel(to, face, [s0, s1], [y0, y1], 0.02, GLASS);
  for (const [a, b, c, d] of [
    [s0 - 0.25, s0, y0 - 0.25, y1 + 0.25],
    [s1, s1 + 0.25, y0 - 0.25, y1 + 0.25],
    [s0, s1, y1, y1 + 0.25],
    [s0, s1, y0 - 0.25, y0],
  ] as const)
    block(to, face, [a, b], [c, d], [0, 0.12], ROUGH);
}
