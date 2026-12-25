// The steps of the steep alleys: worn concrete with a lighter front edge.

import type { Flight } from "../../core/stairs.ts";
import type { Point } from "../../core/shapes.ts";
import { Builder, colour, lighter, type Paint, type Place, type Solid } from "../shapes/builder.ts";

const TREAD: Paint = { colour: colour("#b09a7e"), layer: "worn", worn: 0.5 };
const FRONT: Paint = { ...TREAD, colour: lighter(TREAD.colour, 0.86), worn: 0.8 };
/** How far the sides go down, where no wall stands beside them. */
const DEEP = 0.5;

export function drawSteps(flights: readonly Flight[]): Solid {
  const to = new Builder();
  for (const { edges, heights, foot } of flights)
    heights.forEach(([left, right], k) => {
      const [[a, b], [d, c]] = [edges[k]!, edges[k + 1]!];
      const before = heights[k - 1] ?? [foot - DEEP, foot - DEEP];
      const at = ([x, z]: Point, y: number): Place => [x, y, z];
      to.quad([at(a, left), at(b, right), at(c, right), at(d, left)], TREAD);
      to.quad([at(a, before[0]), at(b, before[1]), at(b, right), at(a, left)], FRONT);
      to.quad([at(d, left - DEEP), at(a, left - DEEP), at(a, left), at(d, left)], FRONT);
      to.quad([at(b, right - DEEP), at(c, right - DEEP), at(c, right), at(b, right)], FRONT);
    });
  return to.finish();
}
