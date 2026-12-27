// The shapes of palms and trees. Every leaflet of a palm is a triangle of its own, so no pictures with holes are needed. On a
// tree a triangle is a twig: its small leaves are cut out of it when it is drawn.
//
// Crowns of palms are drawn around their heart, in metres. Trunks and trees are one metre high and get their size later.

import { chanceOf } from "../../core/chance.ts";
import { BUSH, FRUIT, OLIVE } from "../../core/plants.ts";
import { colour, mixed, type Colour } from "../shapes/builder.ts";

export interface Leaves {
  position: Float32Array;
  normal: Float32Array;
  /** Colour, and how much light reaches the place: 0 deep inside, 1 outside. */
  tint: Uint8Array;
  /** Place on the twig: across from -1 to 1, along from 0 to 1. Below 0 along means that nothing is cut out. */
  twig?: Float32Array;
}

type Spot = readonly [number, number, number];

class Sheaf {
  private readonly position: number[] = [];
  private readonly normal: number[] = [];
  private readonly tint: number[] = [];
  private readonly twig: number[] = [];

  triangle(
    corners: readonly Spot[],
    normals: readonly Spot[],
    paint: Colour,
    open: readonly number[],
    isTwig = false,
  ) {
    this.twig.push(...(isTwig ? [1, 0, -1, 0, 0, 1] : [0, -1, 0, -1, 0, -1]));
    corners.forEach((p, i) => {
      this.position.push(...p);
      this.normal.push(...normals[i % normals.length]!);
      this.tint.push(
        ...paint.map((v) => Math.round(v * 255)),
        Math.round(open[i % open.length]! * 255),
      );
    });
  }

  quad(
    [a, b, c, d]: readonly [Spot, Spot, Spot, Spot],
    normals: readonly Spot[],
    paint: Colour,
    open: readonly number[],
  ) {
    const n = (i: number) => normals[i % normals.length]!;
    const o = (i: number) => open[i % open.length]!;
    this.triangle([a, b, c], [n(0), n(1), n(2)], paint, [o(0), o(1), o(2)]);
    this.triangle([a, c, d], [n(0), n(2), n(3)], paint, [o(0), o(2), o(3)]);
  }

  finish(): Leaves {
    return {
      position: Float32Array.from(this.position),
      normal: Float32Array.from(this.normal),
      tint: Uint8Array.from(this.tint),
      ...(this.twig.some((v) => v > 0) && { twig: Float32Array.from(this.twig) }),
    };
  }
}

const add = (a: Spot, b: Spot, by = 1): Spot => [
  a[0] + b[0] * by,
  a[1] + b[1] * by,
  a[2] + b[2] * by,
];
const unit = ([x, y, z]: Spot): Spot => {
  const long = Math.hypot(x, y, z) || 1;
  return [x / long, y / long, z / long];
};
const cross = (a: Spot, b: Spot): Spot => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];

const YOUNG = colour("#79824f");
const GREEN = colour("#566138");
const DARK = colour("#424c2d");
const OLD = colour("#7c7048");
const DRY = colour("#9b8059");
const STALK = colour("#a39a62");
const BARK = colour("#8d745b");
const NOTCH = colour("#604b39");

/** How the six crowns differ: number of leaves, their length, and how far the old ones hang. */
const CROWNS = [
  { leaves: 50, long: 4.2, hang: 0.55, dry: 3 },
  { leaves: 43, long: 3.9, hang: 0.35, dry: 0 },
  { leaves: 56, long: 4.4, hang: 0.75, dry: 5 },
  { leaves: 40, long: 4.1, hang: 0.45, dry: 2 },
  { leaves: 47, long: 3.7, hang: 0.6, dry: 0 },
  { leaves: 52, long: 4.1, hang: 0.9, dry: 7 },
] as const;

/** Metres from the heart of a palm to the tips of its leaves. */
export const REACH = 4.7;

/** The crown of a palm. With `fine` every leaflet is there, otherwise only a few broad ones. */
export function crown(kind: number, fine: boolean): Leaves {
  const { leaves, long, hang, dry } = CROWNS[kind]!;
  const to = new Sheaf();
  const chance = chanceOf(4001 + kind);
  const count = fine ? leaves : Math.round(leaves * 0.68);
  for (let i = 0; i < count + dry; i++) {
    const isDry = i >= count;
    // From the upright young leaves in the middle to the old ones that hang.
    const age = isDry ? 1 : (i + 0.5) / count;
    const way = i * 2.39996 + (chance() - 0.5) * 0.35;
    const climb = isDry
      ? -0.9 - chance() * 0.35
      : 1.42 - age ** 0.9 * (1.45 + hang) + (chance() - 0.5) * 0.22;
    const length =
      long *
      (isDry ? 0.72 : 0.72 + 0.28 * Math.sin(Math.min(1, age * 1.9) * 1.571)) *
      (0.93 + chance() * 0.14);
    const droop = (isDry ? 0.1 : 0.2 + 0.2 * Math.cos(climb)) * length;
    const out: Spot = [Math.cos(way), 0, Math.sin(way)];
    const beside: Spot = [-out[2], 0, out[0]];
    const at = (t: number): Spot => {
      const far = 0.12 + t * length * Math.cos(climb);
      return [out[0] * far, 0.1 + t * length * Math.sin(climb) - droop * t * t, out[2] * far];
    };
    const along = (t: number) => unit(add(at(t + 0.02), at(t - 0.02), -1));
    const paint = isDry
      ? mixed(DRY, OLD, chance() * 0.5)
      : age < 0.14
        ? mixed(YOUNG, GREEN, age / 0.14)
        : mixed(mixed(GREEN, DARK, chance()), OLD, Math.max(0, age - 0.78) * 1.6);
    /** Light reaches the tips, and hardly the heart. The hanging leaves lie in the shade of the others. */
    const openAt = (t: number) =>
      (0.34 + 0.66 * Math.sqrt(t)) * (isDry ? 0.55 : 1 - 0.36 * age ** 2);
    /** Soft: turned outwards from the crown as much as up from the leaf. */
    const turned = (p: Spot, up: Spot) => unit(add(unit(add(p, [0, 0.7, 0])), up, 0.9));

    if (!fine) {
      // A few broad leaflets instead of many narrow ones, so the edge of the leaf stays ragged.
      const pairs = isDry ? 2 : 4;
      for (let k = 0; k < pairs; k++) {
        const [t0, t1] = [0.1 + (0.86 * k) / pairs, 0.1 + (0.86 * (k + 1.1)) / pairs];
        const [a, b] = [at(t0), at(t1)];
        const reach = 0.84 * Math.sin(Math.min(1, t0 * 1.5 + 0.25) * 1.571) * (1.1 - t0 * 0.55);
        for (const side of [1, -1]) {
          const tip = add(
            add(add(b, beside, side * reach * 0.7), along(t1), reach * (0.45 + t0 * 0.5)),
            [0, 1, 0],
            isDry ? -reach * 0.5 : reach * (0.22 - age * 0.3),
          );
          const up = unit(add([0, 1, 0], beside, -side * 0.45));
          to.triangle([a, b, tip], [turned(a, up), turned(b, up), turned(tip, up)], paint, [
            openAt(t0) * 0.9,
            openAt(t1) * 0.9,
            openAt(Math.min(1, t1 + 0.15)),
          ]);
        }
      }
      continue;
    }

    // The stalk.
    const [a, b, c] = [at(0), at(0.45), at(0.92)];
    for (const [p, q, w0, w1, t] of [
      [a, b, 0.045, 0.025, 0.2],
      [b, c, 0.025, 0.006, 0.7],
    ] as const)
      to.quad(
        [add(p, beside, w0), add(p, beside, -w0), add(q, beside, -w1), add(q, beside, w1)],
        [turned(p, [0, 1, 0]), turned(p, [0, 1, 0]), turned(q, [0, 1, 0]), turned(q, [0, 1, 0])],
        isDry ? paint : mixed(STALK, paint, t),
        [openAt(0), openAt(0), openAt(t), openAt(t)],
      );
    const pairs = isDry ? 8 : 14;
    for (let k = 0; k < pairs; k++) {
      const t = 0.17 + 0.83 * ((k + 0.5) / pairs) ** 0.94;
      const foot = at(t);
      const way_ = along(t);
      const up = unit(cross(way_, beside));
      const top: Spot = up[1] < 0 ? [-up[0], -up[1], -up[2]] : up;
      // Longest a little before the middle, short at the tip.
      const reach =
        (0.7 * Math.sin(Math.min(1, t * 1.5 + 0.12) * 1.571) * (1.15 - t * 0.62) + 0.05) *
        (isDry ? 0.7 : 1);
      for (const side of [1, -1]) {
        const lean = 0.55 + t * 0.75 + (chance() - 0.5) * 0.24;
        const lift = isDry ? -0.7 : 0.42 - age * 0.35 + (chance() - 0.5) * 0.3;
        const tip = add(
          add(add(foot, beside, side * reach * 0.86), way_, reach * lean),
          top,
          reach * lift,
        );
        const w = 0.058;
        const n = turned(foot, unit(add(top, beside, -side * 0.45)));
        to.triangle(
          [add(foot, way_, -w), add(foot, way_, w), add(tip, [0, -1, 0], reach * 0.16)],
          [n, n, turned(tip, top)],
          k % 3 ? paint : mixed(paint, YOUNG, 0.18),
          [openAt(t) * 0.85, openAt(t) * 0.85, openAt(Math.min(1, t + 0.2))],
        );
      }
    }
  }
  // The stumps of cut leaves below the heart.
  const sides = fine ? 7 : 5;
  for (let i = 0; i < sides; i++) {
    const [a, b] = [i, i + 1].map((k) => (k / sides) * Math.PI * 2) as [number, number];
    const round = (turn: number, r: number, y: number): Spot => [
      Math.cos(turn) * r,
      y,
      Math.sin(turn) * r,
    ];
    const n = (turn: number): Spot => [Math.cos(turn), 0.1, Math.sin(turn)];
    to.quad(
      [round(b, 0.17, -0.85), round(a, 0.17, -0.85), round(a, 0.3, 0.05), round(b, 0.3, 0.05)],
      [n(b), n(a), n(a), n(b)],
      mixed(BARK, DRY, 0.4),
      [0.6, 0.6, 0.3, 0.3],
    );
  }
  return to.finish();
}

/** A trunk with the scars of its old leaves, one metre high. */
export function trunk(fine: boolean): Leaves {
  const to = new Sheaf();
  const [sides, rings] = fine ? [8, 15] : [5, 1];
  const wide = (t: number) => 0.185 + 0.1 * Math.max(0, 1 - t * 9) ** 2 - 0.03 * t;
  const chance = chanceOf(77);
  for (let k = 0; k < rings; k++) {
    const [t0, t1] = [k / rings, (k + 1) / rings];
    // Each ring stands out a little at its top, like the stumps of the leaves.
    const [r0, r1] = fine ? [wide(t0) * 0.93, wide(t1) * 1.1] : [wide(t0), wide(t1)];
    for (let i = 0; i < sides; i++) {
      const spot = (turn: number, r: number, y: number): Spot => [
        Math.cos(turn) * r,
        y,
        Math.sin(turn) * r,
      ];
      const [a, b] = [i, i + 1].map((one) => ((one + (k % 2) * 0.5) / sides) * Math.PI * 2) as [
        number,
        number,
      ];
      const n = (turn: number): Spot => unit([Math.cos(turn), fine ? -0.25 : 0, Math.sin(turn)]);
      to.quad(
        [spot(b, r0, t0), spot(a, r0, t0), spot(a, r1, t1), spot(b, r1, t1)],
        [n(b), n(a), n(a), n(b)],
        fine ? mixed(BARK, NOTCH, chance() * 0.45) : mixed(BARK, NOTCH, 0.35),
        [fine ? 0.55 : 0.9, fine ? 0.55 : 0.9, 1, 1],
      );
    }
  }
  return to.finish();
}

const TREES = {
  [FRUIT]: { leaf: ["#46572b", "#526432", "#3c4c26"], lobes: 5, wide: 0.42, low: 0.3 },
  [OLIVE]: { leaf: ["#6c7356", "#5e674a", "#787f62"], lobes: 7, wide: 0.46, low: 0.26 },
  [BUSH]: { leaf: ["#596237", "#4a5529", "#666d42"], lobes: 5, wide: 0.5, low: 0 },
} as const;

/** A tree or a bush, one metre high with its trunk. */
export function tree(kind: typeof FRUIT | typeof OLIVE | typeof BUSH, fine: boolean): Leaves {
  const { leaf, lobes, wide, low } = TREES[kind];
  const to = new Sheaf();
  const chance = chanceOf(910 + kind);
  const paints = leaf.map(colour);
  const middle = (1 + low) / 2;
  const balls = Array.from({ length: lobes }, (_, i) => {
    const turn = i * 2.4 + chance();
    const far = i ? 0.2 + chance() * 0.08 : 0;
    const size = wide * (i ? 0.56 + chance() * 0.16 : 0.74);
    const y = middle + (chance() - 0.5) * 0.24;
    return {
      at: [Math.cos(turn) * far, Math.min(y, 1 - size * 0.8), Math.sin(turn) * far] as Spot,
      size,
    };
  });
  const count = fine ? 900 : 170;
  const long = fine ? 0.088 : 0.21;
  for (let i = 0; i < count; i++) {
    const { at, size } = balls[i % lobes]!;
    const y = 1 - 1.75 * chance();
    const turn = chance() * Math.PI * 2;
    const flat = Math.sqrt(Math.max(0, 1 - y * y));
    const way: Spot = [Math.cos(turn) * flat, y, Math.sin(turn) * flat];
    const deep = 0.8 + chance() * 0.25;
    const p = add(at, [way[0], way[1] * 0.82, way[2]], size * deep);
    const n = unit(add(way, unit(add(p, [0, middle, 0], -1)), 0.8));
    // A leaf lies loosely on the ball, turned by chance.
    const side = unit(cross(n, [chance() - 0.5, chance() - 0.5, chance() - 0.5]));
    const up = cross(n, side);
    const open =
      Math.min(1, 0.3 + 0.75 * Math.max(0, (p[1] - low) / (1 - low))) * (0.7 + 0.3 * deep);
    to.triangle(
      [
        add(p, side, long * 0.6),
        add(p, side, -long * 0.6),
        add(add(p, up, long * 1.25), n, (chance() - 0.35) * long),
      ],
      [n],
      paints[i % paints.length]!,
      [open],
      true,
    );
  }
  if (low)
    for (let i = 0; i < 5; i++) {
      const [a, b] = [i, i + 1].map((k) => (k / 5) * Math.PI * 2) as [number, number];
      const r = 0.035;
      to.quad(
        [
          [Math.cos(b) * r, 0, Math.sin(b) * r],
          [Math.cos(a) * r, 0, Math.sin(a) * r],
          [Math.cos(a) * r * 0.8, low + 0.2, Math.sin(a) * r * 0.8],
          [Math.cos(b) * r * 0.8, low + 0.2, Math.sin(b) * r * 0.8],
        ],
        [
          [Math.cos(b), 0, Math.sin(b)],
          [Math.cos(a), 0, Math.sin(a)],
          [Math.cos(a), 0, Math.sin(a)],
          [Math.cos(b), 0, Math.sin(b)],
        ],
        NOTCH,
        [0.7, 0.7, 0.3, 0.3],
      );
    }
  return to.finish();
}
