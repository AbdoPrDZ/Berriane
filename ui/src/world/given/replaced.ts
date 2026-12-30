// Leaves single houses out of the shapes that many houses share, and brings them back. Nothing is drawn anew for this: the triangles of
// a house become points, and get their corners back.

import type { BufferAttribute } from "three";
import type { Barrier } from "../../core/walls.ts";
import type { Solid } from "../shapes/builder.ts";

/** Where a house is counted: the houses outside the ksar begin again at 0. */
export type Where = "ksar" | "outside";

const gone: Record<Where, ReadonlySet<number>> = { ksar: new Set(), outside: new Set() };
const watchers = new Set<() => void>();

/** Says which houses are not drawn. */
export function replace(next: Record<Where, ReadonlySet<number>>) {
  Object.assign(gone, next);
  for (const look of watchers) look();
}

/**
 * Keeps a shape free of the houses that are gone, until the answer is called. `first` is where its triangles begin in `index`.
 */
export function cut(
  index: BufferAttribute,
  { parts = [], index: { length } }: Pick<Solid, "parts" | "index">,
  where: Where,
  first = 0,
): () => void {
  /** The corners of houses that are gone now, by the place where they begin. */
  const kept = new Map<number, ArrayLike<number>>();
  const look = () => {
    for (let k = 0; k < parts.length; k += 2) {
      const [house, from] = [parts[k]!, parts[k + 1]! + first];
      const to = (parts[k + 3] ?? length) + first;
      const old = kept.get(from);
      if (gone[where].has(house) === (old !== undefined) || from === to) continue;
      const { array } = index;
      if (old) {
        array.set(old, from);
        kept.delete(from);
      } else {
        kept.set(from, array.slice(from, to));
        array.fill(array[from]!, from, to);
      }
      index.addUpdateRange(from, to - from);
      index.needsUpdate = true;
    }
  };
  look();
  watchers.add(look);
  return () => watchers.delete(look);
}

/** The walls that stop a visitor. A given building stops them as high as it is. */
export class Fences {
  private barriers: Barrier[] = [];
  private ksar = 0;
  private stairs = new Map<number, number>();
  private tops = new Map<number, number>();
  /** How high the walls of ordinary houses are. */
  private readonly before = new Map<number, number>();

  /** The walls have come. They are changed in place, so whoever holds them knows it. */
  know({
    barriers,
    ksar,
    stairs,
  }: {
    barriers: Barrier[];
    ksar: number;
    stairs: Map<number, number>;
  }) {
    this.before.clear();
    Object.assign(this, { barriers, ksar, stairs });
    this.change(this.tops);
  }

  /** The heights of given buildings, by the number of the house, counted through ksar and outside. */
  change(tops: Map<number, number>) {
    for (const [i, high] of this.before) this.barriers[i]!.high = high;
    this.before.clear();
    this.tops = tops;
    if (this.barriers.length === 0) return;
    for (const [house, top] of tops) {
      this.raise(house, top);
      const stair = house < this.ksar ? this.stairs.get(house) : undefined;
      if (stair !== undefined) this.raise(stair, -Infinity);
    }
  }

  private raise(i: number, high: number) {
    const barrier = this.barriers[i]!;
    this.before.set(i, barrier.high);
    barrier.high = high;
  }
}
export const fences = new Fences();
