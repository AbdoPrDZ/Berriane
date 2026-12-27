// The keys that move the visitor.

import type { Mode } from "./move.ts";
import type { Wish } from "./pose.ts";

export const NOTHING: Wish = {
  ahead: 0,
  right: 0,
  up: 0,
  turn: 0,
  tilt: 0,
  fast: false,
  faster: false,
  jump: false,
};

type Asks = Partial<Omit<Wish, "fast" | "faster" | "jump">>;
const KEYS: Record<string, Asks> = {
  KeyW: { ahead: 1 },
  KeyS: { ahead: -1 },
  KeyA: { right: -1 },
  KeyD: { right: 1 },
  ArrowUp: { ahead: 1 },
  ArrowDown: { ahead: -1 },
  ArrowLeft: { turn: -1 },
  ArrowRight: { turn: 1 },
  KeyJ: { turn: -1 },
  KeyL: { turn: 1 },
  KeyI: { tilt: -1 },
  KeyK: { tilt: 1 },
  KeyR: { tilt: -1 },
  KeyF: { tilt: 1 },
};
const MORE: Record<Mode, Record<string, Asks>> = {
  /** The arrows turn the town, and plus and minus bring it nearer. */
  overview: {
    ArrowUp: { tilt: -1 },
    ArrowDown: { tilt: 1 },
    Equal: { up: -1 },
    NumpadAdd: { up: -1 },
    Minus: { up: 1 },
    NumpadSubtract: { up: 1 },
    KeyE: { up: 1 },
    KeyQ: { up: -1 },
    PageUp: { up: 1 },
    PageDown: { up: -1 },
  },
  /** With the arrows somebody walks to all sides, as with the letters. */
  walk: { ArrowLeft: { right: -1 }, ArrowRight: { right: 1 } },
  fly: {
    KeyE: { up: 1 },
    KeyQ: { up: -1 },
    Space: { up: 1 },
    KeyC: { up: -1 },
    PageUp: { up: 1 },
    PageDown: { up: -1 },
  },
};
const FAST = ["ShiftLeft", "ShiftRight"];
const JUMP = "Space";

const asksOf = (key: string, mode: Mode): Asks | undefined => MORE[mode][key] ?? KEYS[key];

/** Whether the page has something to do for a key. */
export const isMoving = (key: string, mode: Mode) =>
  asksOf(key, mode) !== undefined || (mode === "walk" && key === JUMP);
export const isFast = (key: string) => FAST.includes(key);

/** What all keys ask for together: those that are held, and those that were pressed since the last picture. */
export function wishOf(
  held: ReadonlySet<string>,
  mode: Mode,
  pressed: ReadonlySet<string> = new Set(),
): Wish {
  const wish = { ...NOTHING };
  for (const key of held)
    for (const [what, by] of Object.entries(asksOf(key, mode) ?? {}) as [keyof Asks, number][])
      wish[what] = Math.min(1, Math.max(-1, wish[what] + by));
  wish.fast = FAST.some((key) => held.has(key));
  wish.faster = FAST.some((key) => pressed.has(key));
  wish.jump = mode === "walk" && pressed.has(JUMP);
  return wish;
}
