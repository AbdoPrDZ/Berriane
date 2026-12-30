// The simple form of the houses outside the ksar: open walls and a flat roof. Windows, doors and the edge of the terrace are drawn
// by the material `solid(true)`, so a house needs only few triangles.

import type { Quarter } from "../../../core/houses.ts";
import { proofOfHouse } from "../../../core/proof.ts";
import { areaOf, centreOf, cornersOf, nearestOn, type Point } from "../../../core/shapes.ts";
import { Builder, type Paint, type Solid } from "../../shapes/builder.ts";
import { BAY, styleOf } from "./bays.ts";
import { planOf, type Wall } from "./rules.ts";

export function drawSimple(which: readonly number[], houses: readonly Quarter[]): Solid {
  const to = new Builder();
  for (const i of which) {
    to.begin(i);
    to.proof = proofOfHouse(houses[i]!);
    drawHouse(to, houses[i]!, houses);
  }
  return to.finish();
}

function drawHouse(to: Builder, house: Quarter, all: readonly Quarter[]) {
  const { ring, floor, roof, top, levels } = house;
  const plan = planOf(house, all);
  const { wall: render, worn, storey, jetty, variant } = plan;
  const shut: Paint = { colour: render, layer: "worn", worn };
  plan.walls.forEach((wall, i) => {
    const { a, b, low, blank, side } = wall;
    const paint: Paint = blank
      ? shut
      : { colour: render, layer: "render", worn, style: styleOf(levels, side, variant) };
    if (jetty?.wall !== i) {
      piece(to, wall, [a, b], [low, top], floor, roof, paint);
      return;
    }
    const under = floor + storey;
    const [c, d] = moved(wall, jetty.out);
    piece(to, wall, [a, b], [low, under], floor, roof, paint);
    piece(to, wall, [c, d], [under, top], floor, roof, paint);
    to.upright(a, c, under, top, shut);
    to.upright(d, b, under, top, shut);
    const strip: Point[] = [a, c, d, b];
    to.level(strip, under, shut, true);
    to.level(strip, top, shut);
  });

  const flat: Paint = { colour: plan.roof, layer: plan.bare ? "worn" : "render", worn };
  const corners = cornersOf(ring);
  const middle = centreOf(corners);
  const parapet = top - roof;
  if (!isRound(corners, middle)) to.level(corners, top, flat);
  // Each part of the roof knows how far it lies from its edge, and where that edge looks.
  else
    corners.forEach((a, i) => {
      const b = corners[(i + 1) % corners.length]!;
      const turn = Math.atan2(-(b[0] - a[0]), b[1] - a[1]);
      const deep = nearestOn(middle, a, b).far;
      const corner = ([x, z]: Point, up: number) =>
        to.corner([x, top, z], [0, 1, 0], flat, turn, up, parapet);
      const [p, q, r] = [corner(a, 0), corner(b, 0), corner(middle, deep)];
      to.triangle(p, r, q);
    });
  const { stair } = plan;
  if (stair && stair.top > top + 0.3) {
    stair.ring.forEach((a, i) => to.upright(a, stair.ring[(i + 1) % 4]!, top, stair.top, shut));
    to.level(stair.ring, stair.top, shut);
  }
}

/** The line of a wall, so many metres before it. */
export function moved({ a, b, long }: Wall, out: number): [Point, Point] {
  const [ux, uz] = [((b[1] - a[1]) / long) * out, (-(b[0] - a[0]) / long) * out];
  return [
    [a[0] + ux, a[1] + uz],
    [b[0] + ux, b[1] + uz],
  ];
}

/** A stretch of wall with its bays. Its height counts from the floor to the roof, so the material finds the storeys. */
function piece(
  to: Builder,
  { bays, first }: Wall,
  [a, b]: [Point, Point],
  [low, high]: [number, number],
  floor: number,
  roof: number,
  paint: Paint,
) {
  to.quad(
    [
      [b[0], low, b[1]],
      [a[0], low, a[1]],
      [a[0], high, a[1]],
      [b[0], high, b[1]],
    ],
    paint,
    {
      along: [(bays + first) * BAY, first * BAY],
      up: [low - floor, high - floor],
      tall: roof - floor,
    },
  );
}

/** Whether its middle sees every edge. */
const isRound = (ring: Point[], [x, z]: Point) =>
  areaOf(ring) > 4 &&
  ring.every((a, i) => {
    const b = ring[(i + 1) % ring.length]!;
    return (a[0] - x) * (b[1] - z) - (b[0] - x) * (a[1] - z) > 0.2;
  });
