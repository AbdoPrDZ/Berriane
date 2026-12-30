// Draws the houses of the ksar in three levels of detail, in tiles.

import type { Given } from "../../../core/given.ts";
import type { House } from "../../../core/houses.ts";
import { proofOfHouse } from "../../../core/proof.ts";
import { centreOf, cornersOf, distance, inset, type Point } from "../../../core/shapes.ts";
import {
  Builder,
  colour,
  lighter,
  mixed,
  type Colour,
  type Paint,
  type Solid,
} from "../../shapes/builder.ts";
import { barred, door, glazed, shutters, spout, surround } from "../../shapes/joinery.ts";
import {
  block,
  fill,
  panel,
  shapeOf,
  straight,
  wall,
  type Band,
  type Detail,
  type Face,
} from "../../shapes/masonry.ts";
import { drawGiven } from "./given.ts";
import type { Design, Front, Hole } from "./rules.ts";

/** Metres along the side of a tile. All houses of a tile are drawn at once. */
export const TILE = 110;
const DARK: Paint = { colour: colour("#2a211a"), layer: "render" };
const STEP: Paint = { colour: colour("#b3a084"), layer: "worn", worn: 0.4 };
const IRON: Paint = { colour: colour("#4c4a47"), layer: "metal" };
/** The edges of a wall are never sharp. */
export const SOFT = 0.06;

type Heights = (x: number, z: number) => number;

/** The houses of each tile, by the name of the tile. */
export function tilesOf(houses: readonly House[]): Map<string, number[]> {
  const tiles = new Map<string, number[]>();
  houses.forEach(({ ring }, i) => {
    const [x, z] = centreOf(ring);
    const key = `${Math.floor(x / TILE)},${Math.floor(z / TILE)}`;
    const list = tiles.get(key);
    if (list) list.push(i);
    else tiles.set(key, [i]);
  });
  return tiles;
}

export function drawHouses(
  which: readonly number[],
  houses: readonly House[],
  designs: readonly Design[],
  land: Heights,
  detail: Detail,
  /** Shapes that somebody gave, by the number of their house. */
  given: ReadonlyMap<number, Given> = new Map(),
): Solid {
  const to = new Builder();
  for (const i of which) {
    const shape = given.get(i);
    to.begin(i);
    to.proof = shape ? "given" : proofOfHouse(houses[i]!);
    if (shape) drawGiven(to, shape, houses[i]!, land, detail);
    else drawHouse(to, houses[i]!, designs[i]!, houses, given, land, detail);
  }
  return to.finish();
}

function drawHouse(
  to: Builder,
  house: House,
  design: Design,
  all: readonly House[],
  given: ReadonlyMap<number, Given>,
  land: Heights,
  detail: Detail,
) {
  const { ring, beside, foot, roof, top } = house;
  const paint: Paint = { colour: design.wall, layer: "render", worn: design.worn };
  const fine = detail === 0;
  const edge = fine ? top - SOFT : top;

  // Behind a neighbour only what rises above it can be seen.
  let along = 0;
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length]!;
    if (beside[i]! >= 0) {
      // The edge of the neighbour is rounded off, so the wall begins a little deeper.
      // A given shape may have a part that is lower than its top, so nothing is left out beside it.
      const next = beside[i]!;
      const low = given.has(next) ? foot : Math.max(foot, all[next]!.top - SOFT * 1.5);
      if (edge > low)
        to.upright(a, b, low, edge, paint, { foot: house.floor, tall: top - house.floor, along });
    }
    along += distance(a, b);
  });
  for (const front of design.fronts) drawFront(to, front, design, paint, edge, foot, land, detail);

  const cover: Paint = { colour: design.roof, layer: "worn", worn: design.worn };
  const inside: Paint = { ...paint, colour: design.inside, worn: design.worn * 0.6 };
  const inner = parapet(to, cornersOf(ring), house, paint, inside, fine);
  if (!inner) return;
  const { well, stair } = design;
  if (!well || detail === 2) to.level(inner, roof, cover);
  else drawWell(to, inner, well, roof, cover, paint, detail);
  if (stair) drawStair(to, stair, roof, design.inside, paint, detail);
}

/** The edge around a terrace. Gives the outline of the terrace, or nothing when the roof is too narrow for one. */
export function parapet(
  to: Builder,
  outer: Point[],
  { roof, top }: Pick<House, "roof" | "top">,
  paint: Paint,
  inside: Paint,
  fine: boolean,
): Point[] | undefined {
  const edge = fine ? top - SOFT : top;
  const inner = inset(outer, 0.24);
  if (!inner) {
    to.level(outer, edge, paint);
    return undefined;
  }
  const upper = fine ? inset(outer, SOFT) : undefined;
  if (upper) {
    slope(to, outer, upper, edge, top, paint);
    to.band(upper, inner, top, paint);
  } else to.band(outer, inner, edge, paint);
  inner.forEach((a, i) =>
    to.upright(inner[(i + 1) % inner.length]!, a, roof, upper ? top : edge, inside),
  );
  return inner;
}

/** Sloping strips between two rings with the same corners. */
function slope(
  to: Builder,
  outer: Point[],
  inner: Point[],
  low: number,
  high: number,
  paint: Paint,
) {
  outer.forEach((a, i) => {
    const k = (i + 1) % outer.length;
    const [b, c, d] = [outer[k]!, inner[k]!, inner[i]!];
    to.quad(
      [
        [b[0], low, b[1]],
        [a[0], low, a[1]],
        [d[0], high, d[1]],
        [c[0], high, c[1]],
      ],
      paint,
    );
  });
}

function drawFront(
  to: Builder,
  front: Front,
  { foot }: Design,
  paint: Paint,
  top: number,
  deep: number,
  land: Heights,
  detail: Detail,
) {
  const { a, b, holes, street, spouts } = front;
  const face = straight(a, b, top, land);
  const high = foot && street ? foot.high : 0;
  if (detail > 0) {
    to.upright(a, b, deep, top, paint, {
      foot: (face.foot(0) + face.foot(face.long)) / 2,
      tall: top - face.foot(0),
      along: front.along,
    });
    if (high && detail === 1)
      fill(
        to,
        face,
        [
          [0, face.foot(0) - 0.4],
          [face.long, face.foot(face.long) - 0.4],
          [face.long, face.foot(face.long) + high],
          [0, face.foot(0) + high],
        ],
        { ...paint, colour: foot!.colour },
        { out: 0.02 },
      );
    for (const hole of holes) {
      const { kind, shut } = hole;
      if (detail === 2 && kind === "slit") continue;
      const open = kind === "slit" || (kind === "window" && shut !== "shutters");
      panel(
        to,
        face,
        [hole.at - hole.wide / 2, hole.at + hole.wide / 2],
        [hole.low, hole.high],
        0.05,
        open ? DARK : { colour: hole.paint, layer: kind === "window" ? "wood" : "metal" },
      );
    }
    return;
  }
  const bands: Band[] = [{ to: top, paint }];
  if (high)
    bands.unshift({ to: (s) => face.foot(s) + high, paint: { ...paint, colour: foot!.colour } });
  wall(to, face, bands, holes, detail);
  for (const hole of holes) drawHole(to, face, hole, detail);
  for (const s of spouts) spout(to, face, s, top - 0.75, detail);
}

function drawHole(to: Builder, face: Face, hole: Hole, detail: Detail) {
  const { kind, shut, paint, edge, at, wide, low } = hole;
  if (edge) surround(to, face, hole, 0.1, { colour: edge, layer: "render", worn: 0.2 }, detail);
  if (kind === "door" || kind === "gate") {
    const wood = paint[0] > paint[2] * 1.2;
    door(to, face, hole, { colour: paint, layer: wood ? "wood" : "metal", worn: 0.4 }, detail, {
      leaves: kind === "gate" || wide > 1.1 ? 2 : 1,
      boards: wood,
    });
    const rise = low - Math.min(face.foot(at - wide / 2), face.foot(at + wide / 2));
    if (rise > 0.06)
      block(
        to,
        face,
        [at - wide / 2 - 0.12, at + wide / 2 + 0.12],
        [low - rise - 0.3, low - (rise > 0.22 ? rise / 2 : 0)],
        [0, 0.3],
        STEP,
      );
    // The sill between the leaves and the front of the wall.
    fill(to, face, shapeOf({ ...hole, low: low - 0.2, high: low }, 2), STEP);
  } else if (kind === "slit" || shut === "bars")
    barred(to, face, hole, kind === "slit" ? IRON : { colour: paint, layer: "metal" }, detail);
  else if (shut === "shutters")
    shutters(to, face, hole, { colour: paint, layer: "wood" }, detail, {
      out: -hole.deep * 0.8,
      slat: 0.1,
    });
  else glazed(to, face, hole, { colour: paint, layer: "wood" }, detail);
}

/** The terrace around the opening to the sky, its rim, and the dark court below. */
function drawWell(
  to: Builder,
  terrace: Point[],
  well: Point[],
  roof: number,
  cover: Paint,
  paint: Paint,
  detail: Detail,
) {
  // The terrace is a face that lies on its back.
  const flat: Face = {
    at: (s, y, out) => [s, roof + out, y],
    front: () => [0, 1, 0],
    leftwards: true,
    foot: () => 0,
    long: 1,
    top: 0,
  };
  fill(to, flat, terrace, cover, { holes: [well] });
  const rim = roof + 0.42;
  const deep = roof - 2.7;
  const thick = detail === 0 ? 0.16 : 0;
  const outer = thick ? (inset(well, -thick) ?? well) : well;
  const shaded: Paint = { ...paint, colour: mixed(paint.colour, DARK.colour, 0.2) };
  well.forEach((a, i) => {
    const b = well[(i + 1) % well.length]!;
    to.upright(outer[i]!, outer[(i + 1) % outer.length]!, roof, rim, paint);
    to.upright(b, a, deep, rim, shaded, { foot: deep });
  });
  if (thick) to.band(outer, well, rim, paint);
  to.level(well, deep, { ...cover, colour: lighter(cover.colour, 0.8) });
}

export function drawStair(
  to: Builder,
  { ring, top }: NonNullable<Design["stair"]>,
  roof: number,
  inside: Colour,
  paint: Paint,
  detail: Detail,
) {
  const walls: Paint = { ...paint, colour: mixed(paint.colour, inside, 0.3) };
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length]!;
    if (i !== 1 || detail === 2) {
      to.upright(a, b, roof, top, walls);
      return;
    }
    const face = straight(a, b, top, () => roof);
    const hole = { at: face.long / 2, wide: 0.72, low: roof + 0.12, high: roof + 1.78, deep: 0.16 };
    if (detail) {
      to.upright(a, b, roof, top, walls);
      panel(to, face, [hole.at - 0.36, hole.at + 0.36], [hole.low, hole.high], 0.04, DARK);
      return;
    }
    wall(to, face, [{ to: top, paint: walls }], [hole], detail);
    fill(to, face, shapeOf(hole, detail), DARK, { out: -hole.deep });
  });
  to.level(ring, top, walls);
}
