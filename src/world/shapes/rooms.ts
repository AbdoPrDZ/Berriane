// Plain rows of windows and doors, for buildings whose use and size are known but whose details no picture shows.

import type { Paint } from "./builder.ts";
import type { Hole } from "./mass.ts";
import type { Face } from "./masonry.ts";

export interface Rooms {
  /** How many openings stand in a row, and on which stretch of the wall. */
  count: number;
  span?: [number, number];
  wide: number;
  /** Lower and upper edge over the floor. */
  sill: number;
  high: number;
  kind: Hole["kind"];
  paint: Paint;
  leaves?: number;
  edge?: { wide: number; paint: Paint };
  /** Which openings of the lowest row are doors. */
  doors?: number[];
  door?: { wide: number; high: number; paint: Paint; leaves?: number };
}

/** The openings of a wall on each of its floors. Where the ground rises over a window, there is none. */
export function rooms(face: Face, floors: number[], plan: Rooms): Hole[] {
  const { count, wide, sill, high, kind, paint, doors = [], door } = plan;
  const [from, to] = plan.span ?? [0.8, face.long - 0.8];
  return floors.flatMap((floor, level) =>
    Array.from({ length: count }, (_, i): Hole[] => {
      const at = from + ((to - from) * (i + 0.5)) / count;
      const ground = face.foot(at);
      if (!level && door && doors.includes(i)) {
        const low = Math.max(ground, floor) + 0.08;
        const { leaves = 1 } = door;
        const { wide, paint } = door;
        return [{ kind: "door", at, wide, low, high: low + door.high, deep: 0.18, paint, leaves }];
      }
      if (floor + sill < ground + 0.5) return [];
      const hole: Hole = {
        kind,
        paint,
        at,
        wide,
        low: floor + sill,
        high: floor + high,
        deep: 0.16,
      };
      if (plan.leaves) hole.leaves = plan.leaves;
      if (plan.edge) hole.edge = plan.edge;
      return [hole];
    }).flat(),
  );
}
