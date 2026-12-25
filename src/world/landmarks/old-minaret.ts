// The old minaret of the Barbora mosque, 1689/90. All measures come from the database, which says how they were found.

import { centreOf, type Point } from "../../core/shapes.ts";
import { colour, type Builder, type Paint, type Place } from "../shapes/builder.ts";
import { fill, reveal, type Detail } from "../shapes/masonry.ts";
import {
  capOf,
  crownInside,
  crownLine,
  shaft,
  sideOf,
  widthAt,
  type Crown,
  type Profile,
  type Tower,
} from "../shapes/tower.ts";
import type { Make } from "./landmark.ts";

export const TALL = 19.5;
/** Height of the ochre part over the wall of the terrace. */
const FREE = 12;
/** From the tips down, as a share of `FREE`: the width of a side, as the photographs show it. */
const OUTLINE = [
  [0.16, 0.113],
  [0.4, 0.176],
  [0.63, 0.225],
  [0.86, 0.262],
  [1, 0.275],
] as const;
/** Width of a side at the street. */
const AT_STREET = 4.4;
const HORNS = 1.05;
const OPENINGS = 1.9;

/**
 * Slits: metres below the tips, and how far to the side as a share of half the width. The three in the east and the one
 * in the south were read off the photographs from the roof, the two in the west off those from the street. No photograph
 * shows one in the north.
 */
const SLITS: [down: number, aside: number][][] = [
  [[7.2, -0.15]],
  [
    [5.7, 0.15],
    [8.3, -0.3],
    [11, 0.1],
  ],
  [],
  [
    [4.7, 0.1],
    [7.1, -0.1],
  ],
];

const OCHRE: Paint = { colour: colour("#d29a55"), layer: "render", worn: 0.22 };
const FOOT: Paint = { colour: colour("#775750"), layer: "render", worn: 0.35 };
const DARK: Paint = { colour: colour("#2a2119"), layer: "render" };
const GREEN: Paint = { colour: colour("#5b9a84"), layer: "render", worn: 0.3 };
const STEEL: Paint = { colour: colour("#a3a5a6"), layer: "metal" };

/** Half the width of a side at every height above the street. */
export function profileOf(foot: number): Profile {
  const tips = foot + TALL;
  const free = OUTLINE.map(([down, wide]): [number, number] => [
    tips - down * FREE,
    (wide * FREE) / 2,
  ]);
  const [[, , ,], [y1, w1], [y2, w2]] = [free[2]!, free[1]!, free[0]!];
  // Towards the tips it goes on as straight as below them.
  const tip = w2 + ((w2 - w1) / (y2 - y1)) * (tips - y2);
  return [
    [foot - 0.6, AT_STREET / 2 + 0.05],
    [foot, AT_STREET / 2],
    ...free.toReversed(),
    [tips, tip],
  ];
}

export const oldMinaret: Make = (ground, sites) => {
  const ring = sites["old-minaret"]![0]!.shape[0]!;
  const at = centreOf(ring);
  const [a, b] = [ring[2]!, ring[3]!];
  // The rectangle of the database is turned from east towards south, a tower from south towards east.
  const turn = -Math.atan2(b[1] - a[1], b[0] - a[0]);
  const foot = ground.at(...at);
  const tips = foot + TALL;
  const profile = profileOf(foot);
  const dip = tips - HORNS;
  const horn = (y: number) => 0.33 - (0.22 * Math.max(0, y - dip)) / HORNS;
  const crown: Crown = { dip, tips, horn };
  const tower: Tower = {
    at,
    turn,
    profile,
    soft: (y) => Math.min(0.16, horn(y) * 0.46),
    foot,
    top: tips,
  };
  const half = (y: number) => widthAt(profile, y);

  return {
    draw(to, detail) {
      const band = foot + 1.2;
      shaft(to, tower, [foot - 0.6, band], FOOT, detail);

      const line = crownLine(tower, crown, detail);
      const holes = [0, 1, 2, 3].map((side) =>
        detail === 2
          ? []
          : [
              roundish(tips - OPENINGS, detail),
              ...SLITS[side]!.map(([down, aside]) => {
                const y = tips - down;
                const s = aside * half(y);
                return slit(s, y);
              }),
            ],
      );
      shaft(to, tower, [band, capOf(crown)], OCHRE, detail, { holes, crown: line });

      for (let side = 0; side < 4; side++) {
        const face = sideOf(tower, side);
        for (const [k, hole] of holes[side]!.entries()) {
          const deep = k ? 0.3 : 0.24;
          reveal(to, face, hole, deep, k ? OCHRE : GREEN);
          fill(to, face, hole, DARK, { out: -deep });
        }
        if (detail < 2)
          speaker(to, face.at(0, tips - OPENINGS - 0.02, 0.02), face.front(0, tips), detail);
      }
      crownInside(to, tower, crown, line, OCHRE, detail);
    },
    barriers: [{ ring, low: foot - 1, high: tips }],
    marks: [
      { at: [at[0], tips - FREE, at[1]], about: 0 },
      { at: sideOf(tower, 2).at(0, tips - 7, 0.1), about: 3 },
    ],
    views: [
      { eye: [at[0] + 32, foot + 13, at[1] - 30], to: [at[0], foot + 11, at[1]] },
      { eye: [at[0] - 1, foot + 2.6, at[1] + 26], to: [at[0], foot + 9, at[1]] },
    ],
  };
};

/** An opening made by hand: round above, flatter below. */
function roundish(y: number, detail: Detail): Point[] {
  const parts = detail === 0 ? 14 : 8;
  return Array.from({ length: parts }, (_, i): Point => {
    const t = (2 * Math.PI * (i + 0.5)) / parts - Math.PI / 2;
    const up = Math.sin(t);
    return [Math.cos(t) * 0.24, y + up * (up > 0 ? 0.28 : 0.2)];
  });
}

const slit = (s: number, y: number): Point[] => [
  [s - 0.055, y - 0.17],
  [s + 0.055, y - 0.17],
  [s + 0.05, y + 0.17],
  [s - 0.05, y + 0.17],
];

/** The loudspeaker in an opening: a horn that looks outwards and a little down. */
function speaker(to: Builder, at: Place, front: Place, detail: Detail) {
  const parts = detail === 0 ? 14 : 7;
  const long = Math.hypot(front[0], front[2]);
  const [ox, oz] = [front[0] / long, front[2] / long];
  const [ux, uz] = [oz, -ox];
  const line: [out: number, radius: number][] = [
    [-0.2, 0.05],
    [0.0, 0.08],
    [0.14, 0.2],
    [0.17, 0.2],
    [0.13, 0.17],
    [0.0, 0.05],
  ];
  const spot = (t: number, [out, r]: [number, number]): Place => {
    const [s, v] = [Math.cos(t) * r, Math.sin(t) * r];
    // Tipped down by 10 degrees.
    const [o, y] = [out * 0.985 + v * 0.17, v * 0.985 - out * 0.17];
    return [at[0] + ux * s + ox * o, at[1] + y, at[2] + uz * s + oz * o];
  };
  for (let j = 0; j + 1 < line.length; j++)
    for (let i = 0; i < parts; i++) {
      const [s, t] = [(2 * Math.PI * i) / parts, (2 * Math.PI * (i + 1)) / parts];
      const paint = j < 3 ? STEEL : { ...STEEL, colour: colour(j === 3 ? "#b5b7b7" : "#5b5c5e") };
      to.quad(
        [
          spot(s, line[j]!),
          spot(t, line[j]!),
          spot(t, line[j + 1]!),
          spot(s, line[j + 1]!),
        ].toReversed() as [Place, Place, Place, Place],
        paint,
      );
    }
}
