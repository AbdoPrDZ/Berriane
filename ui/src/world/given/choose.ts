// Which given buildings are drawn, and how finely. The nearest come first, and together they never become too much.

import type { FormOf } from "../../data/published.ts";
import type { Placed } from "./places.ts";

/** Up to so many metres each form is shown. Beyond the last one stands the ordinary house. */
export const REACH: Record<FormOf, number> = { fine: 55, middle: 300, far: 1200 };
/** Triangles that all of them may show at once, so the town stays quick on integrated graphics. */
export const MOST = 90_000;
/** A form that is already there stays so much longer, so that nothing flickers at the edge. */
const STAYS = 1.2;
const ORDER: FormOf[] = ["fine", "middle", "far"];

export interface Chosen {
  one: Placed;
  form: FormOf;
  away: number;
}

export function choose(
  all: readonly Placed[],
  [x, y, z]: readonly [number, number, number],
  before: ReadonlyMap<string, FormOf> = new Map(),
  reach = 1,
): Chosen[] {
  const near = all
    .map((one) => ({
      one,
      away: Math.hypot(one.model.at[0] - x, Math.max(0, y - one.top[1]), one.model.at[1] - z),
    }))
    .filter(({ away }) => away < REACH.far * reach * STAYS)
    .sort((a, b) => a.away - b.away);
  let left = MOST;
  return near.flatMap(({ one, away }) => {
    const old = before.get(one.model.id);
    const first = ORDER.findIndex(
      (form) => away < REACH[form] * reach * (form === old ? STAYS : 1),
    );
    if (first < 0) return [];
    // Where many stand together, those behind are simpler.
    const form = ORDER.slice(first).find((each) => one.model.triangles[each] <= left);
    if (!form) return [];
    left -= one.model.triangles[form];
    return [{ one, form, away }];
  });
}
