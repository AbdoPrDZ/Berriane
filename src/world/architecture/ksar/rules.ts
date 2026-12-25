// The rules of a house in the ksar: colours, door, openings, terrace. Only few houses are known from photographs, so these rules
// make a house that could stand there. They follow the photographs of the streets and the panorama of 2018, and where these
// say nothing, what OPVM writes about houses of the M'zab: few and small openings, and no view into the house of a neighbour.

import { chanceOf, pick, seedOf } from "../../../core/chance.ts";
import { STREET, type House } from "../../../core/houses.ts";
import {
  areaOf,
  centreOf,
  cornersOf,
  distance,
  inset,
  inside,
  nearestOn,
  type Point,
} from "../../../core/shapes.ts";
import type { Walls } from "../../../core/walls.ts";
import { colour, lighter, mixed, type Colour } from "../../shapes/builder.ts";
import type { Opening } from "../../shapes/masonry.ts";

/**
 * Renders of the walls. Their mix follows the colours counted in the panorama of 2018, the view from Ben Zeaker and the
 * picture of OPVM: pink-brown most of all, then sand and brown, some ochre as in the photograph of an alley, a few red
 * and a few in muted white.
 */
const RENDERS = [
  "#bfa18b",
  "#b99a83",
  "#ae8f7a",
  "#c5aa90",
  "#cab398",
  "#a98a73",
  "#b39378",
  "#c09b78",
  "#c9a473",
  "#ab8067",
  "#a08674",
  "#d9cbb5",
].map(colour);
/** The inside of the parapets. Some terraces are pale blue or white. */
const INSIDES = ["#d9d3c4", "#e2dccd", "#a9c3cb", "#b5cdd0", "#93b9bf"].map(colour);
const SCREED = colour("#b9a48a");
/** The foot of a wall, painted up to the height of a chest: slate blue and grey in the photograph of an alley, brown in others. */
const FEET = ["#767a82", "#858489", "#8d8074", "#93806c", "#7f6b5c", "#a37a5c"].map(colour);
/** Doors and shutters as in the photographs: green, blue, grey and brown. */
const JOINERY = [
  "#5f7a68",
  "#6b7f6d",
  "#6d8798",
  "#5d7487",
  "#7a9b96",
  "#82878a",
  "#6f5a48",
  "#5e4a3a",
  "#7a6450",
].map(colour);
const EDGES = ["#e4ddce", "#d8cbb2", "#c9d6d6"].map(colour);

export interface Hole extends Opening {
  deep: number;
  kind: "door" | "gate" | "window" | "slit";
  /** What closes a window. */
  shut: "shutters" | "bars" | "glass";
  paint: Colour;
  /** A painted edge around it. */
  edge?: Colour | undefined;
}

/** A stretch of wall that can be seen from outside, straight, from the corner `a` to the corner `b`. */
export interface Front {
  a: Point;
  b: Point;
  /** Metres from the first corner of the house to `a`, along its walls. */
  along: number;
  street: boolean;
  holes: Hole[];
  /** Spouts, in metres along the wall. */
  spouts: number[];
}

export interface Design {
  wall: Colour;
  inside: Colour;
  roof: Colour;
  worn: number;
  /** The painted foot of the walls beside a street: how high, and its colour. */
  foot?: { high: number; colour: Colour } | undefined;
  fronts: Front[];
  /** The top of the stair on the terrace. Its door is on the side from the second corner to the third. */
  stair?: { ring: [Point, Point, Point, Point]; top: number } | undefined;
  /** The opening to the sky over the middle of the house. */
  well?: Point[] | undefined;
}

export interface Around {
  /** Height of the ground. */
  land: (x: number, z: number) => number;
  /** All houses and landmarks, to see whether a window has something right before it. */
  walls: Walls;
  /** Walls that belong to something else up to a height above their foot: the shops of the market street. */
  taken: (a: Point, b: Point) => number;
}

/** Metres that stay free between two openings, and at the end of a wall. */
const GAP = 0.35;
/** The least height of a room, and the least that has to be over a window. */
const OVER = 0.3;

/** The designs of all houses, in the same order. */
export function designsOf(houses: readonly House[], around: Around): Design[] {
  const renders: number[] = [];
  return houses.map((house, i) => {
    const chance = chanceOf(seedOf(...centreOf(house.ring), 2));
    // No house has the colour of its neighbour.
    const used = new Set(house.beside.filter((one) => one >= 0 && one < i).map((k) => renders[k]!));
    const free = RENDERS.map((_, k) => k).filter((k) => !used.has(k));
    renders[i] = pick(free.length ? free : RENDERS.map((_, k) => k), chance());
    return design(house, RENDERS[renders[i]]!, around);
  });
}

function design(house: House, render: Colour, { land, walls, taken }: Around): Design {
  const { ring, floor, roof, levels } = house;
  const middle = centreOf(ring);
  const chance = chanceOf(seedOf(...middle, 5));
  const wall = lighter(render, 0.92 + 0.14 * chance());
  const worn = 0.15 + 0.6 * chance();
  const pale = chance() < 0.22;
  const inner = pale ? pick(INSIDES, chance()) : mixed(wall, SCREED, 0.35 * chance());
  const painted = chance() < 0.42;
  const footColour = pick(FEET, chance());
  const footHigh = 0.95 + 0.5 * chance();
  const joinery = pick(JOINERY, chance());
  const second = chance() < 0.7 ? joinery : pick(JOINERY, chance());
  const edge = chance() < 0.3 ? pick(EDGES, chance()) : undefined;
  const closing = pick(["shutters", "shutters", "bars", "glass"] as const, chance());

  const fronts = frontsOf(house);
  // The door: on a street, on a wall that is long enough, and rather on a long one.
  const places = fronts
    .map((front) => ({ front, long: distance(front.a, front.b) }))
    .filter(({ front, long }) => front.street && long > 1.5 && taken(front.a, front.b) === 0)
    .sort((p, q) => q.long - p.long);
  if (places.length > 1 && chance() < 0.35) places.unshift(...places.splice(1, 1));
  const lots = [chance(), chance(), chance(), chance()] as const;
  for (const { front, long } of places) {
    const at = onWall(front, long);
    // A wide gate only where a cart can turn.
    const [mx, mz] = at.spot(long / 2, 2.6);
    const gate =
      long > 4.4 &&
      lots[0] < 0.2 &&
      walls.clear([mx, mz], { low: floor + 0.4, high: floor + 1.8 }, 2) > 1.5;
    const wide = gate ? 2.2 + 0.4 * lots[1] : Math.min(long - 0.7, 0.92 + 0.3 * lots[1]);
    const room = Math.max(0, long / 2 - wide / 2 - GAP);
    // Where it can be opened: nothing stands before it.
    const s = [lots[2], 0.5, 0, 1]
      .map((lot) => long / 2 + (lot * 2 - 1) * room)
      .find((one) => {
        const body = { low: foot(front, one, land) + 0.4, high: floor + 1.8 };
        return walls.clear(at.spot(one, 0.6), body, 0.5) > 0.4;
      });
    if (s === undefined) continue;
    const low = Math.max(foot(front, s - wide / 2, land), foot(front, s + wide / 2, land)) + 0.1;
    const high = Math.min(low + (gate ? 2.35 : 2.02 + 0.2 * lots[3]), roof - 0.25);
    if (high - low < 1.7) continue;
    front.holes.push({
      kind: gate ? "gate" : "door",
      at: s,
      wide,
      low,
      high,
      deep: 0.16 + 0.1 * lots[3],
      shut: "shutters",
      paint: joinery,
      edge,
    });
    break;
  }

  const storey = (roof - floor) / levels;
  for (const front of fronts) {
    const long = distance(front.a, front.b);
    const { spot } = onWall(front, long);
    const shops = taken(front.a, front.b);
    // Houses that look over the grove, a square or a wide street have rows of windows, as the panorama of 2018 shows.
    const airy = walls.clear(spot(long / 2, 7), { low: floor + 3, high: floor + 6 }, 6.6) > 6.5;
    /** How often there is an opening at a place, beside the street and higher up. */
    const often = front.street ? [0.3, airy ? 0.8 : 0.5] : [0.12, airy ? 0.8 : 0.3];
    for (let level = 0; level < levels; level++) {
      const upstairs = level > 0;
      // Few openings, and hardly any in reach of the street.
      const most = Math.floor((long - 2 * GAP) / (upstairs ? (airy ? 1.9 : 2.4) : 3.6));
      for (let k = 0; k < most; k++) {
        const [here, wide_, tall_, off, sill] = [
          chance(),
          chance(),
          chance(),
          chance(),
          chance(),
        ] as const;
        if (here > often[upstairs ? 1 : 0]!) continue;
        const slit = !upstairs || wide_ < (airy ? 0.08 : 0.22);
        const wide = slit ? 0.26 + 0.22 * wide_ : 0.55 + 0.35 * wide_;
        const tall = slit ? 0.3 + 0.25 * tall_ : 0.75 + 0.4 * tall_;
        const share = (long - 2 * GAP) / most;
        const at = GAP + share * (k + 0.5) + (off - 0.5) * Math.max(0, share - wide - GAP) * 0.9;
        const ground = foot(front, at, land);
        const low = upstairs
          ? floor + storey * level + (slit ? 1.35 : 0.85) + 0.35 * sill
          : ground + 2.05 + 0.35 * sill;
        const high = low + tall;
        const hole: Hole = {
          kind: slit ? "slit" : "window",
          at,
          wide,
          low,
          high,
          deep: 0.14 + 0.1 * off,
          shut: slit ? "bars" : closing,
          paint: second,
          edge: slit ? undefined : edge,
        };
        if (at - wide / 2 < GAP || at + wide / 2 > long - GAP) continue;
        if (high > roof - OVER || low < ground + Math.max(1.9, shops)) continue;
        if (front.holes.some((other) => touch(hole, other))) continue;
        // Nobody opens a window onto a wall.
        const before = spot(at, 0.75);
        if (walls.clear(before, { low, high }, 0.5) < 0.45 || walls.over(before) > low) continue;
        front.holes.push(hole);
      }
    }
    if (long > 2.4)
      for (let s = 1.1 + chance() * 1.6; s < long - 0.7; s += 3.8 + chance() * 3)
        if (chance() < 0.7 && walls.over(spot(s, 0.6)) < roof - 0.4) front.spouts.push(s);
  }

  const terrace = inset(cornersOf(ring), 0.24);
  const area = areaOf(ring);
  const stair =
    terrace && area > 38 && chance() < 0.72 ? stairOn(terrace, roof, chance) : undefined;
  const well =
    terrace && area > 72 && chance() < 0.75
      ? wellIn(terrace, middle, stair?.ring, chance)
      : undefined;
  return {
    wall,
    inside: inner,
    roof: mixed(SCREED, wall, 0.25 + 0.4 * chance()),
    worn,
    foot: painted ? { high: footHigh, colour: footColour } : undefined,
    fronts,
    stair,
    well,
  };
}

/** The walls that face a street or open air. Pieces that lie on one line are one wall. */
function frontsOf({ ring, beside }: House): Front[] {
  const fronts: Front[] = [];
  let along = 0;
  const pieces = ring.map((a, i) => {
    const b = ring[(i + 1) % ring.length]!;
    const piece = { a, b, along, open: beside[i]! < 0, street: beside[i] === STREET };
    along += distance(a, b);
    return piece;
  });
  // Begin where a wall begins, not in the middle of one.
  const first = pieces.findIndex(({ open }) => !open);
  const order = first < 0 ? pieces : [...pieces.slice(first), ...pieces.slice(0, first)];
  let last: { front: Front; b: Point } | undefined;
  for (const { a, b, along: from, open, street } of order) {
    if (!open || distance(a, b) < 0.05) {
      if (!open) last = undefined;
      continue;
    }
    if (last && last.front.street === street && nearestOn(a, last.front.a, b).far < 0.04) {
      last.front.b = b;
      continue;
    }
    const front: Front = { a, b, along: from, street, holes: [], spouts: [] };
    fronts.push(front);
    last = { front, b };
  }
  return fronts;
}

/** Ground below a wall. It is drawn along a straight line between its ends. */
const foot = ({ a, b }: Front, s: number, land: Around["land"]) => {
  const t = s / distance(a, b);
  return land(...a) * (1 - t) + land(...b) * t;
};

const onWall = ({ a, b }: Front, long: number) => {
  const [ux, uz] = [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
  return {
    /** The place `out` metres before the wall. */
    spot: (s: number, out: number): Point => [a[0] + ux * s + uz * out, a[1] + uz * s - ux * out],
  };
};

const touch = (one: Hole, other: Hole) =>
  Math.abs(one.at - other.at) < (one.wide + other.wide) / 2 + GAP &&
  one.low < other.high + GAP &&
  one.high > other.low - GAP;

/** The little house over the stair, in a corner of the terrace. */
export function stairOn(terrace: Point[], roof: number, chance: () => number): Design["stair"] {
  const [wide, long, rise, first] = [
    1.9 + 0.7 * chance(),
    2.5 + 1.1 * chance(),
    2.05 + 0.35 * chance(),
    Math.floor(chance() * terrace.length),
  ];
  for (let i = 0; i < terrace.length; i++) {
    const k = (first + i) % terrace.length;
    const [before, at, after] = [
      terrace.at(k - 1)!,
      terrace[k]!,
      terrace[(k + 1) % terrace.length]!,
    ];
    const [p, q] = [distance(at, before), distance(at, after)];
    if (p < wide + 1 || q < long + 1) continue;
    const u: Point = [(before[0] - at[0]) / p, (before[1] - at[1]) / p];
    const v: Point = [(after[0] - at[0]) / q, (after[1] - at[1]) / q];
    if (Math.abs(u[0] * v[0] + u[1] * v[1]) > 0.35) continue;
    const spot = (s: number, t: number): Point => [
      at[0] + u[0] * s + v[0] * t,
      at[1] + u[1] * s + v[1] * t,
    ];
    // In the order of the outline of the house.
    const ring: [Point, Point, Point, Point] = [at, spot(0, long), spot(wide, long), spot(wide, 0)];
    if (!ring.slice(1).every((corner) => isWithin(corner, terrace, 0.02))) continue;
    if (!inside(spot(wide / 2, long / 2), terrace)) continue;
    return { ring, top: roof + rise };
  }
  return undefined;
}

/** A square opening near the middle of the terrace, with room to walk around it. */
function wellIn(
  terrace: Point[],
  middle: Point,
  stair: Point[] | undefined,
  chance: () => number,
): Point[] | undefined {
  const half = 0.65 + 0.55 * chance();
  // It lies along the longest wall.
  let way: Point = [1, 0];
  let most = 0;
  terrace.forEach((a, i) => {
    const b = terrace[(i + 1) % terrace.length]!;
    const long = distance(a, b);
    if (long > most) [most, way] = [long, [(b[0] - a[0]) / long, (b[1] - a[1]) / long]];
  });
  for (const [s, t] of [
    [0, 0],
    [1.2, 0],
    [-1.2, 0],
    [0, 1.2],
    [0, -1.2],
    [2.2, 0],
    [-2.2, 0],
  ] as const) {
    const spot = (u: number, v: number): Point => [
      middle[0] + way[0] * (s + u) - way[1] * (t + v),
      middle[1] + way[1] * (s + u) + way[0] * (t + v),
    ];
    const ring = [spot(-half, -half), spot(half, -half), spot(half, half), spot(-half, half)];
    if (!ring.every((corner) => isWithin(corner, terrace, 0.9))) continue;
    if (stair && ring.some((p) => inside(p, stair) || farFrom(p, stair) < 0.6)) continue;
    if (stair?.some((p) => inside(p, ring))) continue;
    return ring;
  }
  return undefined;
}

const farFrom = (p: Point, ring: Point[]) =>
  Math.min(...ring.map((a, i) => nearestOn(p, a, ring[(i + 1) % ring.length]!).far));

/** Inside, and at least `least` metres from the edge. With a small number it may also lie on the edge. */
const isWithin = (p: Point, ring: Point[], least: number) =>
  least > 0.1
    ? inside(p, ring) && farFrom(p, ring) > least
    : inside(p, ring) || farFrom(p, ring) < least;
