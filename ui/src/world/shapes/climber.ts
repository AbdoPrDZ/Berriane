// Plants that climb on a wall: a thick mat of leaves, with flowers.

import { chanceOf } from "../../core/chance.ts";
import type { Point } from "../../core/shapes.ts";
import { colour, lighter, mixed, type Builder, type Paint, type Place } from "./builder.ts";
import { fill, type Detail, type Face } from "./masonry.ts";

const DARK = colour("#2c4a20");
const LIGHT = colour("#7ba33c");
const FLOWER = colour("#a83a86");

/** The outline that a plant covers, in metres along the wall and heights above the sea. */
export interface Climber {
  outline: Point[];
  /** How far it stands out in the middle. */
  thick: number;
  /** Share of flowers among the leaves. */
  flowers: number;
}

export function climber(
  to: Builder,
  face: Face,
  { outline, thick, flowers }: Climber,
  detail: Detail,
) {
  const mat: Paint = { colour: detail === 2 ? mixed(DARK, LIGHT, 0.35) : DARK, layer: "soil" };
  fill(to, face, outline, mat, { out: detail === 2 ? 0.2 : 0.07 });
  if (detail === 2) return;
  const [low, high] = [
    Math.min(...outline.map(([, y]) => y)),
    Math.max(...outline.map(([, y]) => y)),
  ];
  const [from, until] = [
    Math.min(...outline.map(([s]) => s)),
    Math.max(...outline.map(([s]) => s)),
  ];
  const size = detail ? 0.36 : 0.19;
  const count = Math.round((until - from) * (high - low) * (detail ? 9 : 34));
  const luck = chanceOf(Math.round(from * 97 + high * 13));
  for (let i = 0; i < count; i++) {
    const [s, y] = [from + (until - from) * luck(), low + (high - low) * luck()];
    const deep = within([s, y], outline);
    if (deep <= 0) continue;
    const bulge = thick * Math.min(1, deep / 0.9);
    const out = 0.08 + bulge * (0.35 + 0.65 * luck());
    const isFlower = luck() < flowers;
    const tone = lighter(isFlower ? FLOWER : mixed(DARK, LIGHT, luck()), 0.8 + 0.4 * luck());
    // Each leaf looks out of the wall and a little in some direction.
    const [turn, tilt, roll] = [(luck() - 0.5) * 1.7, (luck() - 0.35) * 1.3, luck() * Math.PI];
    const half = size * (0.55 + 0.5 * luck()) * (isFlower ? 0.8 : 1);
    const corner = (k: number): Place => {
      const a = roll + (k * Math.PI) / 2;
      const [u, v] = [Math.cos(a) * half, Math.sin(a) * half * 0.75];
      return face.at(
        s + (face.leftwards ? -u : u) * Math.cos(turn),
        y + v * Math.cos(tilt),
        out + u * Math.sin(turn) * 0.8 - v * Math.sin(tilt) * 0.8,
      );
    };
    to.quad([corner(0), corner(1), corner(2), corner(3)], { colour: tone, layer: "render" });
  }
}

/** How far a point lies inside an outline that has no dents, or a number below zero. */
function within([x, y]: Point, outline: Point[]): number {
  let least = Infinity;
  let way = 0;
  outline.forEach(([ax, ay], i) => {
    const [bx, by] = outline[(i + 1) % outline.length]!;
    way += ax * by - bx * ay;
  });
  outline.forEach(([ax, ay], i) => {
    const [bx, by] = outline[(i + 1) % outline.length]!;
    const long = Math.hypot(bx - ax, by - ay) || 1;
    const off = ((bx - ax) * (y - ay) - (by - ay) * (x - ax)) / long;
    least = Math.min(least, way > 0 ? off : -off);
  });
  return least;
}
