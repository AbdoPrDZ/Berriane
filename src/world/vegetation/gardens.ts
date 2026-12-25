// Garden walls, wells, channels, low dams and stones of the groves and wadis. No map has them: their form follows
// photographs of the Ballouh, the Soudane and the Zergui, their places follow a rule.

import { chanceOf } from "../../core/chance.ts";
import type { Grove, Weir, Well } from "../../core/plants.ts";
import { boxOf, distance, type Point } from "../../core/shapes.ts";
import type { Barrier } from "../../core/walls.ts";
import { Builder, colour, type Paint, type Place, type Solid } from "../shapes/builder.ts";
import { boulder, finer, lowWall } from "../shapes/stones.ts";

type Heights = (x: number, z: number) => number;

const EARTH: Paint = { colour: colour("#b48b69"), layer: "render", worn: 0.95 };
const PALE: Paint = { colour: colour("#c2a37f"), layer: "render", worn: 0.8 };
const WATER_LINE: Paint = { colour: colour("#8f8067"), layer: "worn", worn: 0.6 };
const RUBBLE: Paint = { colour: colour("#a98364"), layer: "stone", worn: 0.5 };
const CONCRETE: Paint = { colour: colour("#b9a58c"), layer: "worn", worn: 0.9 };
const SOIL: Paint = { colour: colour("#96704f"), layer: "soil" };
const DAMP: Paint = { colour: colour("#5f4530"), layer: "soil" };
const STONES = ["#a58c74", "#8f745c", "#b9a188"].map((one): Paint => ({
  colour: colour(one),
  layer: "rock",
}));
const WOOD: Paint = { colour: colour("#6b5340"), layer: "wood" };
const THICK = 0.42;
/** Metres along the side of the squares that are drawn at once. */
const TILE = 300;
/** Metres up to which they are drawn. Further away a wall is thinner than a point of the picture. */
export const SEEN = 260;

/** Uneven like a wall of earth: the same bumps at the same place every time. */
const bump = (x: number, z: number) =>
  0.13 * Math.sin(x * 1.7 + z * 0.9) + 0.09 * Math.sin(x * 0.6 - z * 1.3 + 1.2) - 0.05;

const high = (land: Heights, tall: number) => (x: number, z: number) =>
  land(x, z) + tall + bump(x, z);

export interface GardenTile {
  shape: Solid;
}

export function drawGardens(
  { walls, wells, channels, weirs, stones }: Grove,
  land: Heights,
): GardenTile[] {
  const tiles = new Map<string, Builder>();
  const builder = ([x, z]: Point) => {
    const key = `${Math.floor(x / TILE)},${Math.floor(z / TILE)}`;
    const known = tiles.get(key);
    if (known) return known;
    const one = new Builder();
    tiles.set(key, one);
    return one;
  };
  walls.forEach(({ line, tall }, i) => {
    // Beside a wadi the wall also holds the bank, and stands on the bed. Such walls are built of stones.
    const foot = (x: number, z: number) => {
      const around = [-2.2, 0, 2.2].flatMap((a) => [land(x + a, z), land(x, z + a)]);
      return Math.min(...around) - 0.4;
    };
    const holds = line.some(([x, z]) => land(x, z) - foot(x, z) > 1);
    lowWall(
      builder(line[0]!),
      { line: finer(line, 4.5), low: foot, high: high(land, tall), thick: THICK },
      holds ? RUBBLE : i % 3 ? EARTH : PALE,
    );
  });
  for (const one of wells) drawWell(builder(one.at), one, land);
  for (const line of channels) drawChannel(builder(line[0]!), line, land);
  for (const one of weirs) drawWeir(builder(one.line[0]), one, land);
  const chance = chanceOf(1956);
  for (const { at, size } of stones)
    boulder(
      builder(at),
      [at[0], land(...at) - size * 0.08, at[1]],
      [size, size * (0.35 + chance() * 0.3), size * (0.6 + chance() * 0.3)],
      chance() * Math.PI,
      chance,
      STONES[Math.floor(chance() * STONES.length)]!,
      size > 0.85 ? 1 : 2,
    );
  return [...tiles.values()].map((one) => ({ shape: one.finish() }));
}

/** Two small banks of earth with a damp hollow between them. */
function drawChannel(to: Builder, line: Point[], land: Heights) {
  const fine = finer(line, 2.4);
  const [a, b] = [line[0]!, line.at(-1)!];
  const long = distance(a, b) || 1;
  const [u, v] = [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
  /** Metres to the side, and above the ground. */
  const PROFILE = [
    [-0.75, -0.05],
    [-0.42, 0.22],
    [-0.2, 0.05],
    [0.2, 0.05],
    [0.42, 0.22],
    [0.75, -0.05],
  ] as const;
  const at = ([x, z]: Point, [side, up]: readonly [number, number]): Place => {
    const [px, pz] = [x - v * side, z + u * side];
    return [px, land(px, pz) + up, pz];
  };
  for (let i = 1; i < fine.length; i++)
    for (let k = 1; k < PROFILE.length; k++) {
      const [l, r] = [PROFILE[k - 1]!, PROFILE[k]!];
      const [p, q] = [fine[i - 1]!, fine[i]!];
      to.quad([at(p, r), at(p, l), at(q, l), at(q, r)], k === 3 ? DAMP : SOIL);
    }
}

/** The lowest place of the bed under a weir. */
const bedOf = ({ line: [a, b] }: Weir, land: Heights) =>
  Math.min(
    ...[0.3, 0.4, 0.5, 0.6, 0.7].map((t) =>
      land(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t),
    ),
  );
const WEIR = { top: 0.45, front: 2.2, wing: 0.55 };

/** A level crest of concrete, a sloping front on each side, and a higher wing at each bank. */
function drawWeir(to: Builder, weir: Weir, land: Heights) {
  const [a, b] = weir.line;
  const long = distance(a, b);
  const [u, v] = [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
  const bed = bedOf(weir, land);
  const crest = bed + weir.tall;
  const at = (along: number, side: number, y: number): Place => [
    a[0] + u * along - v * side,
    y,
    a[1] + v * along + u * side,
  ];
  const slab = (from: number, till: number, top: number, front: number) => {
    const [t, f] = [WEIR.top, front];
    to.quad([at(from, t, top), at(till, t, top), at(till, -t, top), at(from, -t, top)], CONCRETE);
    const on = { along: [0, till - from] as [number, number], up: [0, 1.5] as [number, number] };
    for (const side of [1, -1]) {
      const low = [at(from, side * f, bed - 0.5), at(till, side * f, bed - 0.5)] as const;
      const up = [at(from, side * t, top), at(till, side * t, top)] as const;
      if (side > 0) to.quad([low[0], low[1], up[1], up[0]], CONCRETE, { ...on, tall: 1.5 });
      else to.quad([low[1], low[0], up[0], up[1]], CONCRETE, { ...on, tall: 1.5 });
    }
    for (const end of [from, till]) {
      const corners = [
        at(end, f, bed - 0.5),
        at(end, t, top),
        at(end, -t, top),
        at(end, -f, bed - 0.5),
      ] as [Place, Place, Place, Place];
      to.quad(end === from ? corners : [corners[3], corners[2], corners[1], corners[0]], CONCRETE);
    }
  };
  slab(2.6, long - 2.6, crest, WEIR.front);
  slab(0, 2.6, crest + WEIR.wing, 0.6);
  slab(long - 2.6, long, crest + WEIR.wing, 0.6);
}

const inWell = ({ at, turn }: Well, u: number, v: number): Point => {
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  return [at[0] + u * c - v * s, at[1] + u * s + v * c];
};
const PILLAR = { u: 0, v: 0.95, foot: 0.34, head: 0.2, tall: 2.7 };
/** The basin: from here to there away from the well, and to each side. */
const BASIN = { from: 2.2, to: 6.8, side: 2.1, high: 0.75 };

/** Two tapered pillars with a beam, a low rim around the shaft, a gutter, and a basin. */
function drawWell(to: Builder, well: Well, land: Heights) {
  const foot = land(...well.at);
  for (const side of [1, -1]) {
    const corners = (half: number, y: number) =>
      (
        [
          [-half, -half],
          [half, -half],
          [half, half],
          [-half, half],
        ] as const
      ).map(([u, v]): Place => {
        const [x, z] = inWell(well, PILLAR.u + u, side * PILLAR.v + v);
        return [x, y, z];
      });
    const low = corners(PILLAR.foot, foot - 0.3);
    const top = corners(PILLAR.head, foot + PILLAR.tall);
    for (let i = 0; i < 4; i++) {
      const k = (i + 1) % 4;
      to.quad([low[k]!, low[i]!, top[i]!, top[k]!], EARTH, {
        along: [0, 0.6],
        up: [0, PILLAR.tall],
        tall: PILLAR.tall,
      });
    }
    to.quad([top[3]!, top[2]!, top[1]!, top[0]!], EARTH);
  }
  const post = (
    u: number,
    v: number,
    y0: number,
    y1: number,
    half: [number, number],
    paint: Paint,
  ) => {
    const ring = [
      inWell(well, u - half[0], v - half[1]),
      inWell(well, u + half[0], v - half[1]),
      inWell(well, u + half[0], v + half[1]),
      inWell(well, u - half[0], v + half[1]),
    ];
    ring.forEach((a, i) => to.upright(a, ring[(i + 1) % 4]!, y0, y1, paint));
    to.level(ring, y1, paint);
  };
  post(0, 0, foot + 2.3, foot + 2.42, [0.06, 1.05], WOOD);
  // The rim of the shaft, on the side away from the basin, and the gutter to the basin.
  const rim: Point[] = [
    inWell(well, -1.15, -0.7),
    inWell(well, 0.25, -0.7),
    inWell(well, 0.25, 0.7),
    inWell(well, -1.15, 0.7),
  ];
  const level = Math.max(...rim.map((p) => land(...p)));
  lowWall(
    to,
    { line: rim, low: () => foot - 0.4, high: () => level + 0.45, thick: 0.28, closed: true },
    PALE,
  );
  to.level(rim, foot - 0.02, { colour: colour("#1d1915"), layer: "render" });
  post(1.3, 0, foot - 0.3, foot + 0.55, [0.95, 0.18], WATER_LINE);
  // The basin.
  const edge = basinOf(well);
  const ground = Math.max(...edge.map((p) => land(...p)));
  lowWall(
    to,
    {
      line: edge,
      low: (x, z) => land(x, z) - 0.4,
      high: () => ground + BASIN.high,
      thick: 0.32,
      closed: true,
    },
    PALE,
  );
  to.level(edge, ground + 0.12, WATER_LINE);
}

const basinOf = (well: Well): Point[] => [
  inWell(well, BASIN.from, -BASIN.side),
  inWell(well, BASIN.to, -BASIN.side),
  inWell(well, BASIN.to, BASIN.side),
  inWell(well, BASIN.from, BASIN.side),
];

/** What nobody can walk through: walls, wells, basins, and the trunks of palms. */
export function gardenBarriers({ plants, walls, wells, weirs }: Grove, land: Heights): Barrier[] {
  const barriers: Barrier[] = [];
  for (const { line, tall } of walls)
    for (let i = 1; i < line.length; i++) {
      const [a, b] = [line[i - 1]!, line[i]!];
      const long = distance(a, b);
      if (long < 0.1) continue;
      const [u, v] = [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
      const half = THICK / 2;
      const ring: Point[] = [
        [a[0] - v * half, a[1] + u * half],
        [b[0] - v * half, b[1] + u * half],
        [b[0] + v * half, b[1] - u * half],
        [a[0] + v * half, a[1] - u * half],
      ];
      const heights = [land(...a), land(...b)];
      barriers.push({ ring, low: Math.min(...heights) - 0.4, high: Math.max(...heights) + tall });
    }
  for (const weir of weirs) {
    const [a, b] = weir.line;
    const long = distance(a, b);
    const [u, v] = [((b[0] - a[0]) / long) * 0.6, ((b[1] - a[1]) / long) * 0.6];
    const bed = bedOf(weir, land);
    const ring: Point[] = [
      [a[0] - v, a[1] + u],
      [b[0] - v, b[1] + u],
      [b[0] + v, b[1] - u],
      [a[0] + v, a[1] - u],
    ];
    barriers.push({ ring, low: bed - 0.5, high: bed + weir.tall });
  }
  for (const well of wells) {
    const foot = land(...well.at);
    const shaft = [
      inWell(well, -1.3, -1.3),
      inWell(well, 0.4, -1.3),
      inWell(well, 0.4, 1.3),
      inWell(well, -1.3, 1.3),
    ];
    barriers.push(
      { ring: shaft, low: foot - 0.4, high: foot + 2.7 },
      { ring: basinOf(well), low: foot - 0.4, high: foot + BASIN.high },
    );
  }
  for (const { at, tall, kind } of plants) {
    const foot = land(...at);
    const wide = kind < 6 ? 0.24 : 0.12;
    barriers.push({
      ring: [0, 1, 2].map((i): Point => {
        const turn = (i * Math.PI * 2) / 3;
        return [at[0] + Math.cos(turn) * wide, at[1] + Math.sin(turn) * wide];
      }),
      low: foot - 0.2,
      high: foot + tall,
    });
  }
  return barriers;
}

/** The outline of a tile, for tests. */
export const reachOf = ({ position }: Solid) => {
  const points: Point[] = [];
  for (let i = 0; i < position.length; i += 3) points.push([position[i]!, position[i + 2]!]);
  return boxOf(points);
};
