// The plants of the groves and what stands between them, as the application gets it.

import { pack, unpack } from "./pack.ts";
import type { Point } from "./shapes.ts";

/** Kinds of plants. There are several crowns of the date palm, so no two neighbours look alike. */
export const PALMS = 6;
export const FRUIT = 6;
export const OLIVE = 7;
export const BUSH = 8;

export interface Plant {
  at: Point;
  kind: number;
  /** Metres from the ground to the heart of a palm, or to the top of a tree. */
  tall: number;
  /** Radians around the upright. */
  turn: number;
}

/** A garden wall from one point to the next, and how high it stands on average. */
export interface GardenWall {
  line: Point[];
  tall: number;
}

/** A well with its basin beside it. `turn` is the direction from the well to the basin. */
export interface Well {
  at: Point;
  turn: number;
}

/** A low dam across a wadi bed, from bank to bank. `tall` is counted from the lowest place of the bed. */
export interface Weir {
  line: [Point, Point];
  tall: number;
}

/** A stone in a wadi bed, `size` metres long. */
export interface Stone {
  at: Point;
  size: number;
}

export interface Grove {
  plants: Plant[];
  walls: GardenWall[];
  wells: Well[];
  /** Small banks of earth that lead the water from a basin into the gardens. */
  channels: Point[][];
  weirs: Weir[];
  stones: Stone[];
}

/** Places are kept in steps of 20 cm, heights in steps of 10 cm. */
const STEP = 0.2;
const FULL = Math.PI * 2;
const near = (value: number) => Math.round(value / STEP);
const turnOf = (turn: number) => Math.round((((turn % FULL) + FULL) % FULL) * (256 / FULL)) & 255;

export function packGrove({ plants, walls, wells, channels, weirs, stones }: Grove): Uint8Array {
  // In rows from north to south, so the numbers in the file resemble their neighbours.
  const sorted = [...plants].sort(
    (a, b) => Math.floor(a.at[1] / 40) - Math.floor(b.at[1] / 40) || a.at[0] - b.at[0],
  );
  return pack(
    { plants: plants.length },
    {
      x: Int16Array.from(sorted, ({ at }) => near(at[0])),
      z: Int16Array.from(sorted, ({ at }) => near(at[1])),
      kind: Uint8Array.from(sorted, ({ kind }) => kind),
      tall: Uint8Array.from(sorted, ({ tall }) => Math.round(tall * 10)),
      turn: Uint8Array.from(sorted, ({ turn }) => turnOf(turn)),
      wallCorners: Uint8Array.from(walls, ({ line }) => line.length),
      wallPlaces: Int16Array.from(walls.flatMap(({ line }) => line.flat().map(near))),
      wallTall: Uint8Array.from(walls, ({ tall }) => Math.round(tall * 10)),
      wellPlaces: Int16Array.from(wells.flatMap(({ at }) => at.map(near))),
      wellTurns: Uint8Array.from(wells, ({ turn }) => turnOf(turn)),
      channelCorners: Uint8Array.from(channels, (line) => line.length),
      channelPlaces: Int16Array.from(channels.flat(2).map(near)),
      weirPlaces: Int16Array.from(weirs.flatMap(({ line }) => line.flat().map(near))),
      weirTall: Uint8Array.from(weirs, ({ tall }) => Math.round(tall * 10)),
      stonePlaces: Int16Array.from(stones.flatMap(({ at }) => at.map(near))),
      stoneSizes: Uint8Array.from(stones, ({ size }) => Math.round(size * 50)),
    },
  );
}

export function readGrove(file: Uint8Array): Grove {
  const { x, z, kind, tall, turn, ...rest } = unpack(file).arrays as Record<string, Uint8Array>;
  const { wallPlaces, wallTall, wellPlaces, wellTurns, weirPlaces, weirTall } = rest;
  const { stonePlaces, stoneSizes } = rest;
  const placeIn = (places: Uint8Array, i: number): Point => [
    places[i * 2]! * STEP,
    places[i * 2 + 1]! * STEP,
  ];
  /** Cuts one long row of places into lines. */
  const linesOf = (corners: Uint8Array, places: Uint8Array) => {
    let start = 0;
    return Array.from(corners, (count) => {
      const line = Array.from({ length: count }, (_, k) => placeIn(places, start + k));
      start += count;
      return line;
    });
  };
  return {
    plants: Array.from(kind!, (one, i) => ({
      at: [x![i]! * STEP, z![i]! * STEP],
      kind: one,
      tall: tall![i]! / 10,
      turn: (turn![i]! / 256) * FULL,
    })),
    walls: linesOf(rest.wallCorners!, wallPlaces!).map((line, i) => ({
      line,
      tall: wallTall![i]! / 10,
    })),
    wells: Array.from(wellTurns!, (one, i) => ({
      at: placeIn(wellPlaces!, i),
      turn: (one / 256) * FULL,
    })),
    channels: linesOf(rest.channelCorners!, rest.channelPlaces!),
    weirs: Array.from(weirTall!, (one, i) => ({
      line: [placeIn(weirPlaces!, i * 2), placeIn(weirPlaces!, i * 2 + 1)],
      tall: one / 10,
    })),
    stones: Array.from(stoneSizes!, (one, i) => ({ at: placeIn(stonePlaces!, i), size: one / 50 })),
  };
}
