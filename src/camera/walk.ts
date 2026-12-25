// Where somebody begins to walk.

import type { Point } from "../core/shapes.ts";
import { distance, pointsOn } from "../core/shapes.ts";
import { turnBetween } from "../core/space.ts";
import type { StreetMap } from "../core/streets.ts";
import type { Paths } from "../core/walk.ts";

/** The free place on the street nearest to a point, looking along it as far as possible in the direction `turn`. */
export function startOf(
  near: Point,
  turn: number,
  paths: Paths,
  streets: StreetMap,
): { at: Point; turn: number } | undefined {
  for (const reach of [25, 80, 250])
    for (const { street, at } of streets.near(near, reach)) {
      const places = pointsOn(street.line, 1)
        .filter((p) => distance(p, at) < 12)
        .sort((a, b) => distance(a, at) - distance(b, at));
      const start = [at, ...places].find((p) => paths.isFree(p));
      if (start) return { at: start, turn: along(street.line, start, turn) };
    }
  return paths.isFree(near) ? { at: near, turn } : undefined;
}

/** The direction of a street at a place: the one of its two that is nearer to `turn`. */
function along(line: Point[], at: Point, turn: number): number {
  const points = pointsOn(line, 1);
  const i = points.reduce(
    (best, p, k) => (distance(p, at) < distance(points[best]!, at) ? k : best),
    0,
  );
  const [a, b] = [points[Math.max(0, i - 3)]!, points[Math.min(points.length - 1, i + 3)]!];
  const way = Math.atan2(b[0] - a[0], a[1] - b[1]);
  return Math.abs(turnBetween(turn, way)) < Math.PI / 2 ? way : way + Math.PI;
}
