// Where the visitor is at the moment, for the map and for the names of what is near. It changes too often for React.

export interface Where {
  /** The visitor on the map, and the direction of view, from north towards east. */
  x: number;
  z: number;
  turn: number;
  /** What the map should show: its middle, and how many metres from side to side. */
  middle: { x: number; z: number; span: number };
}

export let where: Where = { x: 0, z: 0, turn: 0, middle: { x: 0, z: 0, span: 1600 } };
const watchers = new Set<() => void>();

/** Calls `tell` now and after every movement, until the answer is called. */
export function watch(tell: () => void) {
  watchers.add(tell);
  tell();
  return () => {
    watchers.delete(tell);
  };
}

export function moved(now: Where) {
  const { x, z, turn, middle } = where;
  const same =
    Math.abs(now.x - x) + Math.abs(now.z - z) < 0.02 &&
    Math.abs(now.turn - turn) < 0.002 &&
    Math.abs(now.middle.x - middle.x) + Math.abs(now.middle.z - middle.z) < 0.02 &&
    Math.abs(now.middle.span - middle.span) < 0.5;
  if (same) return;
  where = now;
  for (const tell of watchers) tell();
}
