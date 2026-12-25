// Buildings of several wings: upright walls on any outline, with rows of windows and a flat roof. The mosques, schools and
// offices of the wider town are put together from these, each with its own outline and its own openings.

import type { Point } from "../../core/shapes.ts";
import { flatRoof } from "./building.ts";
import { colour, type Builder, type Paint } from "./builder.ts";
import { barred, door, GLASS, glazed, shutters, surround } from "./joinery.ts";
import {
  fill,
  panel,
  shapeOf,
  straight,
  wall,
  type Band,
  type Detail,
  type Face,
  type Opening,
} from "./masonry.ts";

/** An opening with what closes it. */
export interface Hole extends Opening {
  /** `free` stays open, `blind` is a niche. */
  kind: "glazed" | "shutters" | "door" | "barred" | "lattice" | "blind" | "free";
  paint: Paint;
  leaves?: number;
  /** A painted edge around it. */
  edge?: { wide: number; paint: Paint };
}

const DARK: Paint = { colour: colour("#231d18"), layer: "render" };

/** Openings in a row, spread evenly between two points of a wall. */
export const row = (count: number, [from, to]: [number, number], one: Omit<Hole, "at">): Hole[] =>
  Array.from({ length: count }, (_, i) => ({
    ...one,
    at: from + ((to - from) * (i + 0.5)) / count,
  }));

export interface Mass {
  /** Its outline on the map, clockwise. */
  ring: Point[];
  /** Heights above the sea: the roof, and the upper edge of the walls around it. */
  floor: number;
  top: number;
  wall: Paint;
  roof: Paint;
  /** The inner sides of the walls around the roof, and their upper edge. */
  inner?: Paint;
  /** A painted foot, so many metres high. */
  foot?: { high: number; paint: Paint };
  /** Openings of the side that begins at a corner, by the number of the corner. */
  holes?: Record<number, Hole[]>;
  /** Sides that are drawn elsewhere. */
  skip?: number[];
}

type Land = (x: number, z: number) => number;

export const sideOfRing = (ring: Point[], i: number, top: number, land: Land): Face =>
  straight(ring[i]!, ring[(i + 1) % ring.length]!, top, land);

/** A wall with everything that closes its openings. */
export function front(
  to: Builder,
  face: Face,
  bands: Band[],
  holes: Hole[],
  detail: Detail,
  span?: [number, number],
) {
  // From far away an opening is a dark patch on the wall. Only what can be looked through stays open.
  const cut = detail === 2 ? holes.filter(({ kind }) => kind === "free") : holes;
  wall(to, face, bands, cut, detail, span);
  for (const hole of holes) close(to, face, hole, detail);
}

function close(to: Builder, face: Face, hole: Hole, detail: Detail) {
  const { kind, paint, leaves, edge, ...opening } = hole;
  if (kind === "free") return;
  if (detail === 2) {
    const flat = kind === "glazed" ? GLASS : kind === "barred" ? DARK : paint;
    return fill(to, face, shapeOf(opening, 2), flat, { out: 0.03 });
  }
  const back = -(opening.deep ?? 0.2);
  if (edge) surround(to, face, opening, edge.wide, edge.paint, detail);
  if (kind === "glazed") glazed(to, face, opening, paint, detail, { leaves: leaves ?? 2 });
  else if (kind === "door") door(to, face, opening, paint, detail, { leaves: leaves ?? 1 });
  else if (kind === "barred") barred(to, face, opening, paint, detail);
  else if (kind === "lattice") lattice(to, face, opening, paint, detail);
  else if (kind === "blind") fill(to, face, shapeOf(opening, detail), paint, { out: back });
  else {
    fill(to, face, shapeOf(opening, detail), DARK, { out: back });
    shutters(to, face, opening, paint, detail, {
      out: back + 0.02,
      leaves: leaves ?? 2,
      slat: 0.1,
    });
  }
}

/** A panel of small rhombic holes, as they are set into walls here for air. */
function lattice(to: Builder, face: Face, opening: Opening, paint: Paint, detail: Detail) {
  const { at, wide, low, high } = opening;
  const back = -(opening.deep ?? 0.2) + 0.12;
  const [s0, s1] = [at - wide / 2, at + wide / 2];
  if (detail) {
    const mean = paint.colour.map((v, k) => v * 0.55 + DARK.colour[k]! * 0.45);
    return panel(to, face, [s0, s1], [low, high], back, {
      ...paint,
      colour: mean as unknown as Paint["colour"],
    });
  }
  panel(to, face, [s0, s1], [low, high], back, paint);
  const [across, up] = [Math.round(wide / 0.2), Math.round((high - low) / 0.2)];
  const [w, h] = [wide / across, (high - low) / up];
  for (let j = 0; j <= up * 2; j++)
    for (let i = 0; i <= across; i++) {
      const [s, y] = [s0 + (i + (j % 2 ? 0.5 : 0)) * w, low + (j / 2) * h];
      const [a, b] = [w * 0.34, h * 0.34];
      if (s - a < s0 || s + a > s1 || y - b < low || y + b > high) continue;
      const diamond: Point[] = [
        [s - a, y],
        [s, y - b],
        [s + a, y],
        [s, y + b],
      ];
      fill(to, face, diamond, DARK, { out: back + 0.004 });
    }
}

/** Where the ground dips below the straight line between the two ends of a wall, the wall goes on down to it. */
function skirt(to: Builder, face: Face, land: Land, paint: Paint) {
  const parts = Math.ceil(face.long / 4);
  let deepest = 0;
  for (let i = 1; i < parts; i++) {
    const s = (face.long * i) / parts;
    const [x, , z] = face.at(s, 0, 0.3);
    deepest = Math.max(deepest, face.foot(s) - land(x, z));
  }
  if (deepest < 0.3) return;
  const low = (s: number) => face.foot(s) - 0.45;
  const outline: Point[] = [
    [0, low(0) - deepest],
    [face.long, low(face.long) - deepest],
    [face.long, low(face.long)],
    [0, low(0)],
  ];
  fill(to, face, outline, paint);
}

/** One wing: its walls with their openings, and its roof. */
export function mass(to: Builder, land: Land, one: Mass, detail: Detail) {
  const { ring, floor, top, foot, holes = {}, skip = [] } = one;
  ring.forEach((_, i) => {
    if (skip.includes(i)) return;
    const face = sideOfRing(ring, i, top, land);
    const bands: Band[] = [{ to: top, paint: one.wall }];
    if (foot) bands.unshift({ to: (s) => face.foot(s) + foot.high, paint: foot.paint });
    front(to, face, bands, holes[i] ?? [], detail);
    skirt(to, face, land, foot?.paint ?? one.wall);
  });
  flatRoof(to, ring, floor, top, { wall: one.inner ?? one.wall, floor: one.roof }, 0.22);
}
