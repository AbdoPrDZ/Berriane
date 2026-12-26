import { Refused } from "./refusal.ts";

interface Tries {
  count: number;
  /** Nothing is tried before this moment. */
  until: number;
  forget: number;
}

const MEMORY = 60 * 60 * 1000;
const LONGEST = 5 * 60 * 1000;
const MANY = 20_000;

/** Makes people wait after wrong tries: nothing for the first ones, then 5 seconds, 10, 20, up to 5 minutes. */
export class Throttle {
  readonly #free: number;
  readonly #now: () => number;
  readonly #tries = new Map<string, Tries>();

  constructor(free: number, now: () => number = Date.now) {
    this.#free = free;
    this.#now = now;
  }

  /** Counts a try before it is known whether it is right, so many at the same moment do not slip through. */
  start(key: string) {
    const now = this.#now();
    const old = this.#tries.get(key);
    const tries = old && old.forget > now ? old : { count: 0, until: 0, forget: 0 };
    if (tries.until > now)
      throw new Refused("wait", { seconds: Math.ceil((tries.until - now) / 1000) });
    tries.count++;
    tries.forget = now + MEMORY;
    if (tries.count >= this.#free)
      tries.until = now + Math.min(LONGEST, 5000 * 2 ** (tries.count - this.#free));
    if (this.#tries.size >= MANY) this.#clean(now);
    this.#tries.set(key, tries);
  }

  /** The try was right: everything before it is forgotten. */
  clear(key: string) {
    this.#tries.delete(key);
  }

  /** The try was right, but the wrong ones before it still count. */
  takeBack(key: string) {
    const tries = this.#tries.get(key);
    if (!tries) return;
    tries.count--;
    tries.until = 0;
  }

  #clean(now: number) {
    for (const [key, { forget }] of this.#tries) if (forget <= now) this.#tries.delete(key);
    // Still full: the oldest go first.
    for (const key of this.#tries.keys()) {
      if (this.#tries.size < MANY) break;
      this.#tries.delete(key);
    }
  }
}
