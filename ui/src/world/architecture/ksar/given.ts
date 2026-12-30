// Draws a building whose shape somebody gave, in the place of a house.

import type { Given } from "../../../core/given.ts";
import type { House } from "../../../core/houses.ts";
import type { Layer } from "../../materials/layers.ts";
import type { Builder, Paint, Place } from "../../shapes/builder.ts";
import type { Detail } from "../../shapes/masonry.ts";

/** How much dirt and rain have left on a surface. The small painted things stay clean. */
const WORN: Partial<Record<Layer, number>> = { worn: 0.4, stone: 0.2 };

export function drawGiven(
  to: Builder,
  { at: [x, z], places, normals, surface, surfaces, step, index, always }: Given,
  { top }: Pick<House, "top">,
  land: (x: number, z: number) => number,
  detail: Detail,
) {
  const ground = land(x, z);
  const paints = surfaces.map(({ colour, layer }): Paint => {
    const known = layer as Layer;
    return { colour, layer: known, worn: WORN[known] };
  });
  const made = new Map<number, number>();
  const corner = (i: number) => {
    const known = made.get(i);
    if (known !== undefined) return known;
    const [east, up, south] = [0, 1, 2].map((k) => places[i * 3 + k]! * step) as Place;
    const normal = [0, 1, 2].map((k) => normals[i * 3 + k]! / 127) as Place;
    const place: Place = [x + east, ground + up, z + south];
    const flat = Math.abs(normal[1]) > 0.7;
    const one = flat
      ? to.corner(place, normal, paints[surface[i]!]!, place[0], place[2])
      : to.corner(
          place,
          normal,
          paints[surface[i]!]!,
          east * normal[2] - south * normal[0],
          up,
          top - ground,
        );
    made.set(i, one);
    return one;
  };
  const end = detail === 0 ? index.length : always;
  for (let i = 0; i < end; i += 3)
    to.triangle(corner(index[i]!), corner(index[i + 1]!), corner(index[i + 2]!));
}
