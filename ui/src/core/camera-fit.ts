// Works out from where a photograph was taken: from places that are known in the town and seen in the picture.

export interface Eye {
  x: number;
  y: number;
  z: number;
  /** Direction from north towards east, how far it looks down, and how far the camera leans to the right. */
  turn: number;
  tilt: number;
  lean: number;
  /** Focal length, in widths of the picture. */
  lens: number;
}

export interface Known {
  /** Where it is in the town. */
  at: readonly [x: number, y: number, z: number];
  /** Where it is in the picture: from the middle to the right and down, in widths of the picture. */
  seen: readonly [u: number | undefined, v: number | undefined];
  /** How far off the mark may be, in widths of the picture. Otherwise as exact as an eye can mark it. */
  off?: readonly [u: number, v: number] | undefined;
}

/** What is known before: a value, and how far off it may be. */
export type Hints = Partial<Record<keyof Eye, readonly [value: number, off: number]>>;

const KEYS = ["x", "y", "z", "turn", "tilt", "lean", "lens"] as const;
/** The size of a small step of each number, for the slope of the error. */
const STEP = { x: 0.05, y: 0.05, z: 0.05, turn: 1e-5, tilt: 1e-5, lean: 1e-5, lens: 1e-4 };
/** A point is marked in a photograph with this error, in widths of the picture. */
const MARKING = 0.002;

/** Where a place appears in the picture. Undefined when it lies behind the camera. */
export function project(eye: Eye, [x, y, z]: Known["at"]): [u: number, v: number] | undefined {
  const [dx, dy, dz] = [x - eye.x, y - eye.y, z - eye.z];
  const [s, c] = [Math.sin(eye.turn), Math.cos(eye.turn)];
  const right = dx * c + dz * s;
  const ahead = dx * s - dz * c;
  const [ts, tc] = [Math.sin(eye.tilt), Math.cos(eye.tilt)];
  const deep = ahead * tc - dy * ts;
  const down = -(dy * tc + ahead * ts);
  if (deep < 0.1) return undefined;
  const [ls, lc] = [Math.sin(eye.lean), Math.cos(eye.lean)];
  const [u, v] = [(right / deep) * eye.lens, (down / deep) * eye.lens];
  return [u * lc + v * ls, v * lc - u * ls];
}

/** The direction in which a point of the picture lies, as a way of length 1. */
export function wayTo(eye: Eye, u: number, v: number): [x: number, y: number, z: number] {
  const [ls, lc] = [Math.sin(eye.lean), Math.cos(eye.lean)];
  const right = (u * lc - v * ls) / eye.lens;
  const down = (v * lc + u * ls) / eye.lens;
  const [ts, tc] = [Math.sin(eye.tilt), Math.cos(eye.tilt)];
  const ahead = tc - down * ts;
  const up = -ts - down * tc;
  const [s, c] = [Math.sin(eye.turn), Math.cos(eye.turn)];
  const long = Math.hypot(right, ahead, up);
  return [(right * c + ahead * s) / long, up / long, (right * s - ahead * c) / long];
}

/** How far a known place appears from where it was marked, in widths of the picture. */
export function missOf(eye: Eye, { at, seen }: Known): number {
  const here = project(eye, at);
  if (!here) return 1;
  const [u, v] = seen;
  return Math.hypot(u === undefined ? 0 : here[0] - u, v === undefined ? 0 : here[1] - v);
}

function errors(eye: Eye, known: readonly Known[], hints: Hints): number[] {
  const list: number[] = [];
  for (const { at, seen, off } of known) {
    const here = project(eye, at) ?? [9, 9];
    seen.forEach((value, i) => {
      if (value !== undefined) list.push((here[i]! - value) / (off?.[i] ?? MARKING));
    });
  }
  for (const key of KEYS) {
    const hint = hints[key];
    if (hint) list.push((eye[key] - hint[0]) / hint[1]);
  }
  return list;
}

/** Solves a small set of linear equations. Undefined when they do not settle it. */
function solve(rows: number[][], values: number[]): number[] | undefined {
  const n = values.length;
  const a = rows.map((row, i) => [...row, values[i]!]);
  for (let i = 0; i < n; i++) {
    let best = i;
    for (let j = i + 1; j < n; j++) if (Math.abs(a[j]![i]!) > Math.abs(a[best]![i]!)) best = j;
    if (Math.abs(a[best]![i]!) < 1e-14) return undefined;
    [a[i], a[best]] = [a[best]!, a[i]!];
    for (let j = 0; j < n; j++) {
      if (j === i) continue;
      const share = a[j]![i]! / a[i]![i]!;
      for (let k = i; k <= n; k++) a[j]![k]! -= share * a[i]![k]!;
    }
  }
  return a.map((row, i) => row[n]! / row[i]!);
}

const total = (list: readonly number[]) => list.reduce((sum, value) => sum + value * value, 0);

/** Improves a guess until it no longer gets better (Levenberg and Marquardt). */
export function improve(
  start: Eye,
  known: readonly Known[],
  hints: Hints = {},
): { eye: Eye; cost: number } {
  let eye = start;
  let now = errors(eye, known, hints);
  let cost = total(now);
  let careful = 1e-2;
  for (let round = 0; round < 80; round++) {
    const slopes = KEYS.map((key) => {
      const moved = errors({ ...eye, [key]: eye[key] + STEP[key] }, known, hints);
      return moved.map((value, i) => (value - now[i]!) / STEP[key]);
    });
    const squares = slopes.map((a) =>
      slopes.map((b) => a.reduce((sum, value, i) => sum + value * b[i]!, 0)),
    );
    const pull = slopes.map((a) => -a.reduce((sum, value, i) => sum + value * now[i]!, 0));
    let better = false;
    for (let tries = 0; tries < 8 && !better; tries++) {
      const step = solve(
        squares.map((row, i) =>
          row.map((value, j) => (i === j ? value * (1 + careful) + 1e-12 : value)),
        ),
        pull,
      );
      if (step) {
        const next = { ...eye };
        KEYS.forEach((key, i) => (next[key] += step[i]!));
        if (next.lens > 0.1) {
          const then = errors(next, known, hints);
          const less = total(then);
          if (less < cost) {
            better = true;
            const enough = cost - less < 1e-9 * cost;
            [eye, now, cost] = [next, then, less];
            careful = Math.max(careful / 6, 1e-9);
            if (enough) return { eye, cost };
            continue;
          }
        }
      }
      careful *= 5;
    }
    if (!better) break;
  }
  return { eye, cost };
}

export interface Fit {
  eye: Eye;
  /** How far the known places appear from their marks on average, in widths of the picture. */
  miss: number;
  each: number[];
}

/**
 * Finds the camera from several places to start at. A photograph with few known places often has more than one
 * answer that is nearly right, so the best one is taken.
 */
export function fitCamera(
  known: readonly Known[],
  starts: readonly Pick<Eye, "x" | "y" | "z">[],
  hints: Hints = {},
): Fit {
  let best: { eye: Eye; cost: number } | undefined;
  for (const from of starts) {
    // It looks at the middle of what is known.
    let [s, c] = [0, 0];
    for (const { at } of known) {
      const way = Math.atan2(at[0] - from.x, from.z - at[2]);
      s += Math.sin(way);
      c += Math.cos(way);
    }
    const turn = Math.atan2(s, c);
    for (const lens of hints.lens ? [hints.lens[0]] : [0.8, 1.5, 3, 6]) {
      const one = improve({ ...from, turn, tilt: 0, lean: 0, lens }, known, hints);
      if (!best || one.cost < best.cost) best = one;
    }
  }
  if (!best) throw new Error("There is no place to start from");
  const { eye } = best;
  const each = known.map((one) => missOf(eye, one));
  return { eye, each, miss: each.reduce((sum, one) => sum + one, 0) / each.length };
}

/** Leaves out one place at a time, and says where the others would put it. */
export function leftOut(
  known: readonly Known[],
  { eye }: Fit,
  hints: Hints = {},
): (number | undefined)[] {
  return known.map((one, i) => {
    const others = known.filter((_, j) => j !== i);
    const { eye: other, cost } = improve(eye, others, hints);
    return Number.isFinite(cost) ? missOf(other, one) : undefined;
  });
}
