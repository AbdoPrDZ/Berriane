// Windows with round heads in a white panel, as on the newer buildings of the town.

import type { Builder, Paint } from "./builder.ts";
import { GLASS } from "./joinery.ts";
import { field, fill, shapeOf, type Detail, type Face, type Opening } from "./masonry.ts";
import type { Hole } from "./mass.ts";

/** A white panel on a wall, with one or more arched windows in it. */
export interface Pane {
  at: number;
  wide: number;
  low: number;
  high: number;
  arches: { at: number; wide: number; low: number; high: number; arch?: number }[];
}

/** The holes that the arches of a panel make in the wall behind it. */
export const holesOf = (panes: Pane[], frame: Paint, panel: Paint): Hole[] =>
  panes.flatMap(({ arches }) =>
    arches.map((one) => ({
      kind: "glazed" as const,
      paint: frame,
      arch: one.wide / 2,
      deep: 0.2,
      inner: panel,
      ...one,
    })),
  );

/** The panels themselves, a little in front of the wall. */
export function panes(to: Builder, face: Face, list: Pane[], paint: Paint, detail: Detail) {
  for (const { at, wide, low, high, arches } of list) {
    const outline = field(at - wide / 2, at + wide / 2, low, high);
    const shapes = arches.map((one): Opening => ({ arch: one.wide / 2, ...one }));
    if (detail === 2) {
      fill(to, face, outline, paint, { out: 0.03 });
      for (const one of shapes) fill(to, face, shapeOf(one, 2), GLASS, { out: 0.06 });
    } else {
      const holes = shapes.map((one) => shapeOf(one, detail));
      fill(to, face, outline, paint, { holes, out: 0.03 });
    }
  }
}

/** One window alone in its panel. */
export const single = (
  at: number,
  [low, high]: [number, number],
  wide: number,
  edge = 0.2,
): Pane => ({
  at,
  wide: wide + edge * 2,
  low,
  high,
  arches: [{ at, wide, low: low + edge * 0.8, high: high - edge }],
});
