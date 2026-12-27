/** Random numbers from 0 to 1 that are the same each time for the same seed. */
export function chanceOf(seed: number): () => number {
  let state = Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b) >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A seed for a place, so a house keeps its look when others are added or taken away. */
export const seedOf = (x: number, z: number, more = 0) =>
  (Math.imul(Math.round(x * 4), 73856093) ^
    Math.imul(Math.round(z * 4), 19349663) ^
    Math.imul(more, 83492791)) >>>
  0;

export const pick = <T>(list: readonly T[], chance: number): T =>
  list[Math.min(list.length - 1, Math.floor(chance * list.length))]!;
