// The land between the streets: blocks for houses, and open places.

import {
  areaPathsD,
  differenceD,
  EndType,
  FillRule,
  inflatePathsD,
  intersectD,
  isPositiveD,
  JoinType,
  unionD,
  type PathsD,
} from "clipper2-ts";
import { inside, type Point } from "../../ui/src/core/shapes.ts";
import type { Street } from "../../ui/src/core/streets.ts";
import type { OpenLand } from "../../ui/src/data/schemas.ts";

/** Shapes may have holes. The first ring is the outside. */
export type Shape = Point[][];

/** Outsides run one way round and holes the other. Otherwise two shapes that overlap would cancel each other. */
const toPaths = (shapes: Shape[]): PathsD =>
  shapes.flatMap((rings) =>
    rings.map((ring, i) => {
      const path = ring.map(([x, y]) => ({ x, y }));
      return isPositiveD(path) === (i === 0) ? path : path.reverse();
    }),
  );

/** Puts each hole back into the shape around it. */
function toShapes(paths: PathsD): Shape[] {
  const rings = paths.map((path) => ({
    ring: path.map(({ x, y }) => [x, y] as Point),
    outside: isPositiveD(path),
  }));
  const shapes = rings.filter(({ outside }) => outside).map(({ ring }) => [ring]);
  for (const { ring, outside } of rings) {
    if (outside) continue;
    const around = shapes.find(([outer]) => inside(ring[0]!, outer!));
    around?.push(ring);
  }
  return shapes;
}

export const cut = (shapes: Shape[], away: Shape[]): Shape[] =>
  toShapes(differenceD(toPaths(shapes), toPaths(away), FillRule.NonZero, 3));

export const common = (one: Shape[], other: Shape[]): Shape[] =>
  toShapes(intersectD(toPaths(one), toPaths(other), FillRule.NonZero, 3));

export const join = (shapes: Shape[]): Shape[] =>
  toShapes(unionD(toPaths(shapes), [], FillRule.NonZero, 3));

/** Larger by so many metres, or smaller with a negative number. */
export const grow = (shapes: Shape[], by: number): Shape[] =>
  toShapes(inflatePathsD(toPaths(shapes), by, JoinType.Miter, EndType.Polygon, 2, 3));

export const areaOfShapes = (shapes: Shape[]) => Math.abs(areaPathsD(toPaths(shapes)));

/** The ground of the streets, from wall to wall. */
export function streetGround(streets: Pick<Street, "line" | "width">[]): Shape[] {
  const bands = streets.flatMap(({ line, width }) =>
    inflatePathsD(
      [line.map(([x, y]) => ({ x, y }))],
      width / 2,
      JoinType.Miter,
      EndType.Square,
      2,
      3,
    ),
  );
  return toShapes(unionD(bands, [], FillRule.NonZero, 3));
}

export const isIn = (p: Point, [outer, ...holes]: Shape) =>
  inside(p, outer!) && !holes.some((hole) => inside(p, hole));

export const rectangle = (at: Point, [long, wide]: [number, number], turn: number): Point[] => {
  const [c, s] = [Math.cos((turn * Math.PI) / 180) / 2, Math.sin((turn * Math.PI) / 180) / 2];
  return (
    [
      [1, 1],
      [-1, 1],
      [-1, -1],
      [1, -1],
    ] as Point[]
  ).map(([u, v]) => [at[0] + u * long * c - v * wide * s, at[1] + u * long * s + v * wide * c]);
};

export interface OpenPlace {
  id: string;
  kind: OpenLand["open"][number]["kind"];
  confidence: "sure" | "probable";
  shapes: Shape[];
}

/** Each measured place, as far as the streets around it. */
export function openPlaces(blocks: Shape[], land: OpenLand): OpenPlace[] {
  return land.open.map(({ id, kind, confidence, at, size, turn }) => {
    if (size) {
      const whole: Shape = [rectangle(at, size, turn ?? 0)];
      // The paving of a square goes on where a street crosses it.
      return {
        id,
        kind,
        confidence,
        shapes: kind === "square" ? [whole] : common(blocks, [whole]),
      };
    }
    const block = blocks.find((shape) => isIn(at, shape));
    if (!block) throw new Error(`${id} lies on a street`);
    return { id, kind, confidence, shapes: [block] };
  });
}
