import { Refused } from "./refusal.ts";

const HOUR = 60 * 60 * 1000;
const MANY = 20_000;

/** So many in an hour, for each address or account. It is forgotten when the server starts again. */
export class Limit {
  readonly #now: () => number;
  readonly #seen = new Map<string, { count: number; until: number }>();

  constructor(now: () => number = Date.now) {
    this.#now = now;
  }

  count(key: string, most: number) {
    const now = this.#now();
    const old = this.#seen.get(key);
    const one = old && old.until > now ? old : { count: 0, until: now + HOUR };
    if (one.count >= most)
      throw new Refused("wait", { seconds: Math.ceil((one.until - now) / 1000) });
    one.count++;
    if (this.#seen.size >= MANY) {
      for (const [other, { until }] of this.#seen) if (until <= now) this.#seen.delete(other);
      // Still full: the oldest goes.
      const [first] = this.#seen.keys();
      if (this.#seen.size >= MANY && first !== undefined) this.#seen.delete(first);
    }
    this.#seen.set(key, one);
  }
}
