// The old cemetery beside the ksar with its white shrines.
//
// The forms follow a photograph in colour, the newest photograph and postcard 39. The newest one also shows the old minaret,
// which gives the direction it was taken in; with it the shrines were placed. The graves are plain stones: none of them stands
// for a real one, and no name is written anywhere.

import type { Barrier } from "../../core/walls.ts";
import { chanceOf } from "../../core/chance.ts";
import { inside, inset, nearestOn, type Point } from "../../core/shapes.ts";
import type { Builder, Paint } from "../shapes/builder.ts";
import { colour } from "../shapes/builder.ts";
import { barred } from "../shapes/joinery.ts";
import {
  block,
  fill,
  prism,
  shapeOf,
  straight,
  turnedBody,
  wall,
  type Detail,
  type Opening,
} from "../shapes/masonry.ts";
import {
  cone,
  cornersOfSquare,
  facesOf,
  grave,
  horn,
  inSquare,
  pavilion,
  type Square,
} from "../shapes/shrine.ts";
import { finer, lowWall, piecesOf, upright } from "../shapes/stones.ts";
import type { Make } from "./landmark.ts";

const WHITE: Paint = { colour: colour("#e8e2d8"), layer: "render", worn: 0.15 };
const OLD: Paint = { colour: colour("#d8c6ab"), layer: "worn", worn: 0.5 };
const EARTH: Paint = { colour: colour("#b8926e"), layer: "worn", worn: 0.4 };
const STONE: Paint = { colour: colour("#b08a68"), layer: "rock" };
const DARK: Paint = { colour: colour("#4a3d33"), layer: "render" };
const IRON: Paint = { colour: colour("#4a4540"), layer: "metal" };

/** Along the street, and across it towards the west. */
const TURN = (98 * Math.PI) / 180;
const ROOM: Square = { at: [-21.7, -249.3], half: 1.5, turn: TURN };
const ARCH: Square = { at: [-22.35, -252.05], half: 1.13, turn: TURN };
const SOUTHERN: Square = { at: [-21.2, -245.2], half: 0.98, turn: TURN };
const PILLARS: Square = { at: [-24.6, -259.6], half: 1.08, turn: TURN + 0.2 };
const HORNED: Square = { at: [-24.9, -255.9], half: 0.6, turn: TURN + 0.1 };
const GRAVES: [x: number, z: number, long: number, wide: number, white: boolean][] = [
  [-27.6, -253.6, 2.5, 0.85, true],
  [-28.9, -254.7, 2.5, 0.85, true],
  [-26.4, -250.9, 2.1, 0.9, false],
  [-28.6, -250.6, 2.3, 0.8, false],
  [-30.4, -256.9, 2.2, 0.8, false],
];
const WALL = { high: 1.35, thick: 0.35 };
/** Metres over its highest ground that stay free of drones. */
const QUIET = 5;
const GATE: Point = [-18.4, -255.6];

export const oldCemetery: Make = (ground, sites) => {
  const edge = sites["old-cemetery"]![0]!.shape[0]!;
  const land = (x: number, z: number) => ground.at(x, z);
  const footOf = (one: Square) => Math.max(...cornersOfSquare(one).map((p) => land(...p))) + 0.04;

  // The wall runs just inside the edge, and leaves a gate towards the street.
  const inner = simple(inset(edge, 0.35) ?? edge);
  const corners = finer(inner, 4, true);
  const near = corners
    .map((p, i) => ({ i, far: Math.hypot(p[0] - GATE[0], p[1] - GATE[1]) }))
    .sort((a, b) => a.far - b.far)[0]!.i;
  const round = [...corners.slice(near), ...corners.slice(0, near + 1)];
  const line = shortened(round, 0.7);

  const chance = chanceOf(39);
  const taken = [ROOM, ARCH, SOUTHERN, PILLARS, HORNED].map(
    ({ at, half }) => [at, half + 0.7] as const,
  );
  const stones: { at: Point; high: number; wide: number; turn: number; lean: number }[] = [];
  const box = [0, 1].map((k) => [
    Math.min(...edge.map((p) => p[k as 0 | 1])),
    Math.max(...edge.map((p) => p[k as 0 | 1])),
  ]) as [Point, Point];
  // Rows that are nearly straight, with gaps.
  const [c, s] = [Math.cos(TURN + 0.15), Math.sin(TURN + 0.15)];
  const middle: Point = [(box[0][0] + box[0][1]) / 2, (box[1][0] + box[1][1]) / 2];
  for (let row = -28; row <= 28; row++)
    for (let k = -40; k <= 40; k++) {
      const [skip, a, b, d, e, f] = Array.from({ length: 6 }, chance) as [
        number,
        number,
        number,
        number,
        number,
        number,
      ];
      if (skip < 0.42) continue;
      const [u, v] = [k * 1.05 + (a - 0.5) * 0.8, row * 1.75 + (b - 0.5) * 0.7];
      const at: Point = [middle[0] + u * c - v * s, middle[1] + u * s + v * c];
      if (!inside(at, inner) || awayFrom(at, inner) < 1.2) continue;
      if (taken.some(([p, far]) => Math.hypot(p[0] - at[0], p[1] - at[1]) < far)) continue;
      if (GRAVES.some(([x, z]) => Math.hypot(x - at[0], z - at[1]) < 1.7)) continue;
      stones.push({
        at,
        high: 0.2 + d * d * 0.42,
        wide: 0.16 + e * 0.22,
        turn: TURN + 0.15 + (f - 0.5) * 0.7,
        lean: (a - 0.5) * 0.35,
      });
    }

  const box4 = (one: Square, high: number, more = 0): Barrier => ({
    ring: cornersOfSquare(one, one.half + more),
    low: footOf(one) - 1,
    high,
  });

  return {
    draw(to, detail) {
      // --- The shrine with two parts: an open arch and a closed room
      room(to, ROOM, footOf(ROOM), detail);
      const arch = footOf(ARCH);
      pavilion(
        to,
        {
          square: ARCH,
          foot: arch,
          wall: 2.5,
          arch: { wide: 0.98, high: 2, rise: 0.62, low: 0.95 },
          thick: 0.3,
          horns: { high: 0.86, wide: 0.3 },
        },
        WHITE,
        detail,
      );
      cone(to, ARCH.at, 0.8, [arch + 2.48, arch + 3.95], WHITE, detail);
      if (detail === 0)
        for (const face of facesOf(ARCH, arch, arch + 2.5))
          for (let i = 0; i < 9; i++) {
            // A pierced panel below the opening.
            const s = face.long / 2 - 0.34 + (i % 3) * 0.34;
            const y = arch + 0.36 + Math.floor(i / 3) * 0.17;
            block(to, face, [s - 0.045, s + 0.045], [y, y + 0.09], [-0.01, 0.004], DARK);
          }

      // --- The open one on pairs of twisted pillars
      open(to, PILLARS, footOf(PILLARS), detail);

      // --- The small one in the south
      const south = footOf(SOUTHERN);
      pavilion(
        to,
        {
          square: SOUTHERN,
          foot: south,
          wall: 2.3,
          arch: { wide: 0.95, high: 1.75, rise: 0.5 },
          thick: 0.34,
          horns: { high: 0.8, wide: 0.32 },
        },
        WHITE,
        detail,
      );
      cone(to, SOUTHERN.at, 0.68, [south + 2.28, south + 3.5], WHITE, detail);

      // --- Tombs and graves
      horned(to, HORNED, footOf(HORNED), detail);
      stepped(to, [-24.4, -251.7], land(-24.4, -251.7), detail);
      for (const [x, z, long, wide, white] of GRAVES)
        grave(to, [x, z], TURN + 0.15, [long, wide, 0.24], land(x, z), white ? OLD : EARTH);

      for (const [i, { at, high, wide, turn, lean }] of stones.entries()) {
        if (detail === 2 || (detail === 1 && i % 2)) continue;
        upright(
          to,
          [at[0], land(...at), at[1]],
          { high, wide, thick: wide * 0.45 },
          turn,
          lean,
          STONE,
          detail ? 3 : 4,
        );
      }

      // --- The garden wall
      const own = detail === 2 ? line.filter((_, i) => i % 3 === 0 || i === line.length - 1) : line;
      lowWall(
        to,
        {
          line: own,
          low: (x, z) => land(x, z) - 0.4,
          high: (x, z) => land(x, z) + WALL.high,
          thick: WALL.thick,
        },
        OLD,
      );
      if (detail < 2) {
        const [a, b] = [line.at(-1)!, line[0]!];
        const y = Math.max(land(...a), land(...b));
        const gate = straight(a, b, y + 1.3, () => y);
        const leaf: Opening = { at: gate.long / 2, wide: gate.long, low: y + 0.05, high: y + 1.3 };
        barred(to, gate, { ...leaf, deep: 0 }, IRON, detail, {
          ...IRON,
          colour: colour("#5a5550"),
        });
      }
    },
    barriers: [
      // Nobody flies low over the graves, or comes down among them.
      {
        ring: inset(inner, 0.4) ?? inner,
        low: Math.min(...inner.map((p) => land(...p))) - 2,
        high: Math.max(...inner.map((p) => land(...p))) + QUIET,
      },
      box4(ROOM, footOf(ROOM) + 3),
      box4(ARCH, footOf(ARCH) + 3),
      box4(SOUTHERN, footOf(SOUTHERN) + 3),
      box4(PILLARS, footOf(PILLARS) + 3),
      box4(HORNED, footOf(HORNED) + 1.2, 0.3),
      // Its wall keeps people out: nobody walks over the graves.
      ...piecesOf(line, WALL.thick).map((ring) => ({
        ring,
        low: land(...ring[0]!) - 2,
        high: land(...ring[0]!) + WALL.high + 1,
      })),
      {
        ring: gatePost(line.at(-1)!, line[0]!),
        low: land(...GATE) - 2,
        high: land(...GATE) + WALL.high + 1,
      },
    ],
    marks: [
      { at: [HORNED.at[0], footOf(HORNED) + 1.6, HORNED.at[1]], about: 1 },
      { at: [-50, land(-50, -262) + 1.8, -262], about: 2 },
    ],
    views: [
      // From the street, over the wall. Nobody goes in.
      {
        eye: [-52, land(-52, -240) + 1.7, -240],
        to: [-22.6, footOf(ROOM) + 1.7, -251.6],
      },
      // As the photograph shows it.
      {
        eye: [-32.4, land(-32.4, -260.8) + 1.75, -260.8],
        to: [-22.6, footOf(ROOM) + 1.7, -251.6],
      },
    ],
  };
};

/** The closed room: thick walls that grow a little narrower, a ledge, a small window, a door towards the ksar. */
function room(to: Builder, square: Square, foot: number, detail: Detail) {
  const [ledge, top] = [foot + 2.32, foot + 2.75];
  const faces = facesOf(square, foot, top);
  faces.forEach((face, i) => {
    const small: Opening = {
      at: face.long / 2,
      wide: 0.24,
      low: foot + 1.55,
      high: foot + 1.85,
      deep: 0.3,
    };
    // Seen in postcard 39, on the side towards the ksar.
    const door: Opening = {
      at: face.long / 2,
      wide: 0.85,
      low: foot - 0.1,
      high: foot + 1.65,
      deep: 0.3,
    };
    const own = detail === 2 ? [] : i === 0 ? [door] : i === 1 ? [small] : [];
    wall(to, face, [{ to: ledge, paint: WHITE }], own, detail);
    for (const one of own) fill(to, face, shapeOf(one, detail), DARK, { out: -0.3 });
  });
  prism(to, cornersOfSquare(square, square.half - 0.07), ledge, top, WHITE);
  to.level(cornersOfSquare(square), ledge, WHITE);
  for (const [x, z] of cornersOfSquare(square, square.half - 0.24))
    horn(to, [x, z], [top - 0.05, top + 0.88], 0.36, WHITE, detail, square.turn);
  cone(to, square.at, 1.12, [top - 0.02, top + 1.85], WHITE, detail);
}

/** A cone on four pointed arches, on pairs of pillars, with a low pierced railing between them. */
function open(to: Builder, square: Square, foot: number, detail: Detail) {
  const { half } = square;
  const spring = foot + 1.36;
  const top = foot + 2.42;
  prism(to, cornersOfSquare(square, half + 0.1), foot - 0.4, foot + 0.14, WHITE);
  const arched: Square = square;
  const faces = facesOf(arched, foot, top);
  for (const face of faces) {
    const arch: Opening = {
      at: face.long / 2,
      wide: 1.32,
      low: spring - 0.1,
      high: foot + 2.12,
      arch: 0.74,
    };
    const hole = shapeOf(arch, detail);
    const outline: Point[] = [
      [0, spring],
      [hole[0]![0], spring],
      ...hole.slice(2).toReversed(),
      [hole[1]![0], spring],
      [face.long, spring],
      [face.long, top],
      [0, top],
    ];
    fill(to, face, outline, WHITE);
    const back = straight(at(face, face.long), at(face, 0), top, () => foot);
    fill(
      to,
      back,
      outline.map(([s, y]): Point => [back.long - s, y]),
      { ...WHITE, covered: true },
    );
    if (detail < 2) {
      // The railing, with a row of small points.
      block(to, face, [0.2, face.long - 0.2], [foot + 0.58, foot + 0.66], [-0.16, -0.08], WHITE);
      block(to, face, [0.2, face.long - 0.2], [foot + 0.14, foot + 0.22], [-0.16, -0.08], WHITE);
      const count = detail ? 5 : 11;
      for (let i = 0; i <= count; i++) {
        const s = 0.26 + ((face.long - 0.52) * i) / count;
        block(to, face, [s - 0.025, s + 0.025], [foot + 0.2, foot + 0.76], [-0.15, -0.09], WHITE);
      }
    }
  }
  const ring = cornersOfSquare(square);
  to.level(ring, top, WHITE);
  to.level(cornersOfSquare(square, half - 0.1), foot + 2.16, { ...WHITE, covered: true }, true);
  for (const [u, v] of [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ] as const) {
    for (const [du, dv] of [
      [0, 0],
      [0.27, 0],
      [0, 0.27],
    ] as const) {
      const p = inSquare(square, u * (half - 0.11 - du), v * (half - 0.11 - dv));
      if (detail === 2) {
        if (du || dv) continue;
        prism(to, cornersOfSquare({ at: p, half: 0.1, turn: square.turn }), foot, spring, WHITE, {
          lid: null,
        });
        continue;
      }
      const shaft: [number, number][] = [
        [0.075, foot + 0.12],
        [0.068, spring - 0.1],
        [0.115, spring + 0.01],
      ];
      turnedBody(to, p, shaft, detail ? 5 : 8, WHITE);
    }
    const p = inSquare(square, u * (half - 0.13), v * (half - 0.13));
    horn(to, p, [top - 0.03, top + 0.72], 0.24, WHITE, detail, square.turn);
  }
  cone(to, square.at, 0.72, [top - 0.02, top + 1.28], WHITE, detail);
}

/** The small tomb with many horns: two blocks of different height on a base. */
function horned(to: Builder, square: Square, foot: number, detail: Detail) {
  const piece = (u: number, v: number, half: number): Square => ({
    at: inSquare(square, u, v),
    half,
    turn: square.turn,
  });
  prism(to, cornersOfSquare(piece(0, 0, 0.95)), foot - 0.3, foot + 0.16, WHITE);
  prism(to, cornersOfSquare(piece(-0.25, 0, 0.5)), foot, foot + 0.72, WHITE);
  prism(to, cornersOfSquare(piece(0.5, 0.1, 0.34)), foot, foot + 0.5, WHITE);
  for (const [u, v, y, high] of [
    [-0.62, -0.36, 0.7, 0.42],
    [0.1, -0.36, 0.7, 0.36],
    [-0.62, 0.36, 0.7, 0.42],
    [0.1, 0.36, 0.7, 0.4],
    [0.72, -0.12, 0.48, 0.28],
    [0.72, 0.34, 0.48, 0.28],
    [-0.8, 0.8, 0.14, 0.34],
    [0.8, -0.8, 0.14, 0.34],
  ] as const)
    horn(to, inSquare(square, u, v), [foot + y, foot + y + high], 0.2, WHITE, detail, square.turn);
}

/** The tomb in steps before the large shrine, with a knob on it. */
function stepped(to: Builder, at: Point, foot: number, detail: Detail) {
  for (const [half, low, high] of [
    [0.75, -0.3, 0.25],
    [0.46, 0.25, 0.62],
  ] as const)
    prism(to, cornersOfSquare({ at, half, turn: TURN }), foot + low, foot + high, OLD);
  cone(to, at, 0.24, [foot + 0.6, foot + 1.12], OLD, detail);
}

const at = (face: ReturnType<typeof straight>, s: number): Point => {
  const [x, , z] = face.at(s, 0, -0.16);
  return [x, z];
};

const awayFrom = (p: Point, ring: Point[]) =>
  Math.min(...ring.map((a, i) => nearestOn(p, a, ring[(i + 1) % ring.length]!).far));

/** Without the small steps that the ends of alleys leave in an edge. */
const simple = (ring: Point[]) =>
  ring.filter((p, i) => {
    const q = ring[(i + 1) % ring.length]!;
    return Math.hypot(q[0] - p[0], q[1] - p[1]) > 1.6;
  });

/** A closed line with a gap of twice `by` around its first point. */
function shortened(line: Point[], by: number): Point[] {
  const cut = (a: Point, b: Point): Point => {
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    return [a[0] + ((b[0] - a[0]) * by) / long, a[1] + ((b[1] - a[1]) * by) / long];
  };
  return [cut(line[0]!, line[1]!), ...line.slice(1, -1), cut(line.at(-1)!, line.at(-2)!)];
}

const gatePost = (a: Point, b: Point): Point[] => {
  const [ux, uz] = [(b[0] - a[0]) * 0.1, (b[1] - a[1]) * 0.1];
  return [
    [a[0] - uz, a[1] + ux],
    [b[0] - uz, b[1] + ux],
    [b[0] + uz, b[1] - ux],
    [a[0] + uz, a[1] - ux],
  ];
};
