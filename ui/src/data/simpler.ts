// Makes a simpler form of a given building for the view from far away: corners that lie close together become one.

import { ShapeMaker, type Shape } from "../core/given.ts";

/** Metres of the first try. Each further one is so much coarser. */
const FIRST = 0.12;
const COARSER = 1.4;
/** Coarser than this it would no longer look like a building. Then only its largest pieces are kept. */
const LAST = 3;

/** The same building with at most `most` triangles. One that is simple enough stays as it is. */
export function simpler(shape: Shape, most: number): Shape {
  if (shape.index.length / 3 <= most) return shape;
  for (let cell = FIRST; cell < LAST; cell *= COARSER) {
    const made = joined(shape, cell);
    if (made.index.length / 3 <= most) return made;
  }
  return joined(shape, LAST, most);
}

function joined(
  { places, normals, surface, surfaces, step, index }: Shape,
  cell: number,
  most = Infinity,
) {
  const size = cell / step;
  const pieces: { corners: number[]; area: number }[] = [];
  // Of the corners in one cube the one of the largest walls stays, so the edges of the building stay straight.
  const weights = new Map<string, number>();
  const placeOf = (i: number) => [places[i * 3]!, places[i * 3 + 1]!, places[i * 3 + 2]!];
  for (let i = 0; i < index.length; i += 3) {
    const corners = [index[i]!, index[i + 1]!, index[i + 2]!];
    const area = Math.hypot(...crossOf(corners.map(placeOf)));
    pieces.push({ corners, area });
    for (const one of corners) {
      const key = placeOf(one).join();
      weights.set(key, (weights.get(key) ?? 0) + area);
    }
  }
  const chosen = new Map<string, { place: number[]; weight: number }>();
  const cubeOf = (place: number[]) => place.map((v) => Math.floor(v / size)).join();
  for (const [key, weight] of weights) {
    const place = key.split(",").map(Number);
    const cube = cubeOf(place);
    const old = chosen.get(cube);
    if (!old || weight > old.weight) chosen.set(cube, { place, weight });
  }

  const maker = new ShapeMaker();
  const list: number[] = [];
  const seen = new Set<string>();
  if (most < Infinity) pieces.sort((a, b) => b.area - a.area);
  for (const { corners } of pieces) {
    if (list.length / 3 >= most) break;
    const moved = corners.map((i) => chosen.get(cubeOf(placeOf(i)))!.place);
    const normal = (i: number) => [0, 1, 2].map((k) => normals[i * 3 + k]!);
    // Moving a corner can turn a thin piece over.
    const [x, y, z] = crossOf(moved) as [number, number, number];
    const [u, v, w] = normal(corners[0]!) as [number, number, number];
    if (x * u + y * v + z * w <= 0) continue;
    const key = moved
      .map((place) => place.join())
      .sort()
      .join(" ");
    const paint = surface[corners[0]!]!;
    if (seen.has(key)) continue;
    const made = maker.triangle(
      corners.map((i, k) => [moved[k]!, normal(i)]),
      paint,
    );
    if (!made) continue;
    seen.add(key);
    list.push(...made);
  }
  return maker.finish({ surfaces, step }, list);
}

function crossOf([a, b, c]: number[][]): number[] {
  const [u, v] = [b!, c!].map((p) => p.map((value, k) => value - a![k]!)) as [number[], number[]];
  return [0, 1, 2].map((k) => {
    const [i, j] = [(k + 1) % 3, (k + 2) % 3];
    return u[i]! * v[j]! - u[j]! * v[i]!;
  });
}
