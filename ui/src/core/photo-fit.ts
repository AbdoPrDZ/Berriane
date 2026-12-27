// Finds the camera of a photograph from its marks, and measures with it.

import {
  fitCamera,
  missOf,
  wayTo,
  type Eye,
  type Fit,
  type Hints,
  type Known,
} from "./camera-fit.ts";

export interface Mark {
  what: string;
  /** Metres east and south. */
  at?: readonly number[] | undefined;
  /** Metres above the ground, or above `level`. */
  above?: number | undefined;
  /** Instead of a place: the highest land in this direction, between these distances. */
  hill?: readonly number[] | undefined;
  /** Points of the picture: from the left, and from the top where it is known. */
  seen: readonly number[];
  /** How far off it may be, in points of the picture: from the left, and from the top. */
  off?: readonly number[] | undefined;
  /** The thing it belongs to. It is never measured with this mark. */
  thing?: string | undefined;
}

export interface Photo {
  size: readonly number[];
  from?: { at: readonly number[]; within: number; above: readonly number[] } | undefined;
  /** Everything stands on this height, not on the ground of the town. */
  level?: number | undefined;
  marks?: readonly Mark[] | undefined;
}

type Heights = (x: number, z: number) => number;
/** The earth is round, and the air bends the light a little. */
const DROP = 1 / (2 * 6_371_000 * 1.15);

/** A point of the picture, from the middle to the right and down, in widths of the picture. */
export const inWidths = ([wide, tall]: readonly number[], x: number, y?: number) =>
  [(x - wide! / 2) / wide!, y === undefined ? undefined : (y - tall! / 2) / wide!] as const;

/** The highest land that the camera sees near a column of the picture. */
export function hillAt(
  eye: Eye,
  u: number,
  [near, far]: readonly number[],
  heights: Heights,
): [x: number, y: number, z: number] {
  let top = -Infinity;
  let best: [number, number, number] = [0, 0, 0];
  for (let side = -0.04; side <= 0.04; side += 0.004) {
    const way = eye.turn + Math.atan((u + side) / eye.lens);
    const [s, c] = [Math.sin(way), Math.cos(way)];
    for (let d = near!; d < far!; d += 25) {
      const [x, z] = [eye.x + s * d, eye.z - c * d];
      const y = heights(x, z) - d * d * DROP;
      if ((y - eye.y) / d > top) {
        top = (y - eye.y) / d;
        best = [x, y, z];
      }
    }
  }
  return best;
}

export function fitPhoto(
  photo: Photo,
  ground: Heights,
  without?: string,
): Fit & { names: string[] } {
  const { size, from, level, marks = [] } = photo;
  if (!from) throw new Error("It has no place to start from");
  const heights: Heights = level === undefined ? ground : () => level;
  const used = marks.filter(({ thing }) => without === undefined || thing !== without);
  const [x, z] = [from.at[0]!, from.at[1]!];
  const hints: Hints = {
    x: [x, from.within],
    z: [z, from.within],
    y: [heights(x, z) + from.above[0]!, from.above[1]!],
    lean: [0, 0.02],
    lens: [2, 2],
  };
  const known = (eye?: Eye): Known[] =>
    used.flatMap(({ at, above = 0, hill, seen, off: points }) => {
      const point = inWidths(size, seen[0]!, seen[1]);
      const off = points && ([points[0]! / size[0]!, points[1]! / size[0]!] as const);
      if (at) return [{ at: [at[0]!, heights(at[0]!, at[1]!) + above, at[1]!], seen: point, off }];
      return hill && eye ? [{ at: hillAt(eye, point[0], hill, ground), seen: point, off }] : [];
    });
  const starts = [-0.7, 0, 0.7].flatMap((a) =>
    [-0.7, 0, 0.7].map((b) => {
      const [sx, sz] = [x + a * from.within, z + b * from.within];
      return { x: sx, z: sz, y: heights(sx, sz) + from.above[0]! };
    }),
  );
  let fit = fitCamera(known(), starts, hints);
  // Which land is the highest depends on where the camera stands, and the other way round.
  for (let round = 0; round < 12 && used.some(({ hill }) => hill); round++) {
    const { eye } = fit;
    fit = fitCamera(known(eye), [eye], {
      ...hints,
      y: [heights(eye.x, eye.z) + from.above[0]!, from.above[1]!],
    });
  }
  const last = known(fit.eye);
  const each = last.map((one) => missOf(fit.eye, one));
  return {
    eye: fit.eye,
    each,
    miss: each.reduce((sum, one) => sum + one, 0) / each.length,
    names: used.map(({ what }) => what),
  };
}

/** Heights and widths of something upright whose place is known, from rows of the picture: left, right, down. */
export function measure(
  photo: Photo,
  eye: Eye,
  [x, z]: readonly number[],
  rows: readonly (readonly number[])[],
) {
  const [ax, az] = [x! - eye.x, z! - eye.z];
  const far = Math.hypot(ax, az);
  return rows.map(([left, right, down]) => {
    const [a, b] = [left!, right!].map((px) => {
      const [u, v] = inWidths(photo.size, px, down);
      const [wx, wy, wz] = wayTo(eye, u, v!);
      // Where the ray meets the upright plane through the thing, square to the line to the camera.
      const reach = (far * far) / (wx * ax + wz * az);
      return [eye.x + wx * reach, eye.y + wy * reach, eye.z + wz * reach] as const;
    }) as [readonly [number, number, number], readonly [number, number, number]];
    return { height: (a[1] + b[1]) / 2, width: Math.hypot(a[0] - b[0], a[2] - b[2]) };
  });
}
