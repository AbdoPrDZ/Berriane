// Square towers that grow narrower towards the top, with soft edges. The minarets are made with this, each from its own
// measures.

import type { Point } from "../../core/shapes.ts";
import type { Builder, Paint, Place } from "./builder.ts";
import { fill, turnedBody, type Detail, type Face } from "./masonry.ts";

/** Half the width of a side at a height, from below. */
export type Profile = [y: number, half: number][];

export const widthAt = (profile: Profile, y: number): number => {
  const k = profile.findIndex(([at]) => at >= y);
  if (k <= 0) return (k ? profile.at(-1)! : profile[0]!)[1];
  const [[y0, w0], [y1, w1]] = [profile[k - 1]!, profile[k]!];
  return w0 + ((w1 - w0) * (y - y0)) / (y1 - y0);
};

export interface Tower {
  at: Point;
  /** Direction of its first side, from south towards east. The others follow: east, north, west. */
  turn: number;
  profile: Profile;
  /** Radius of its edges. */
  soft: (y: number) => number;
  foot: number;
  top: number;
}

/** Side 0 looks south, 1 east, 2 north and 3 west, before the tower is turned. */
export function sideOf({ at: [x, z], turn, profile, foot, top }: Tower, side: number): Face {
  const angle = turn + (side * Math.PI) / 2;
  const [ox, oz] = [Math.sin(angle), Math.cos(angle)];
  const [ux, uz] = [oz, -ox];
  return {
    at: (s, y, out) => {
      const far = widthAt(profile, y) + out;
      return [x + ux * s + ox * far, y, z + uz * s + oz * far];
    },
    front: (_, y) => {
      const lean = (widthAt(profile, y - 0.3) - widthAt(profile, y + 0.3)) / 0.6;
      const long = Math.hypot(1, lean);
      return [ox / long, lean / long, oz / long];
    },
    leftwards: false,
    foot: () => foot,
    long: 0,
    top,
  };
}

/** The heights at which a tower gets corners, between two heights. */
const levels = (profile: Profile, low: number, high: number) => [
  low,
  ...profile.map(([y]) => y).filter((y) => y > low + 0.02 && y < high - 0.02),
  high,
];

/**
 * The four sides between two heights, with their openings and their soft edges. `crown` gives the upper edge of a side
 * from its left end to its right end, where it is not level.
 */
export function shaft(
  to: Builder,
  tower: Tower,
  [low, high]: [number, number],
  paint: Paint,
  detail: Detail,
  { holes = [], crown = [] }: { holes?: Point[][][]; crown?: Point[] } = {},
) {
  const { profile, soft } = tower;
  const heights = levels(profile, low, high);
  const edge = (y: number) => widthAt(profile, y) - soft(y);
  for (let side = 0; side < 4; side++)
    fill(
      to,
      sideOf(tower, side),
      [
        ...heights.map((y): Point => [edge(y), y]),
        ...crown.toReversed(),
        ...heights.toReversed().map((y): Point => [-edge(y), y]),
      ],
      paint,
      { holes: holes[side] ?? [] },
    );
  const parts = detail === 0 ? 4 : detail === 1 ? 2 : 1;
  for (let side = 0; side < 4; side++) {
    const angle = tower.turn + (side * Math.PI) / 2;
    const rows = heights.map((y) => {
      const lean = (widthAt(profile, y - 0.3) - widthAt(profile, y + 0.3)) / 0.6;
      const long = Math.hypot(1, lean);
      return Array.from({ length: parts + 1 }, (_, i) => {
        const t = angle + (Math.PI / 2) * (i / parts);
        const at = around(tower, angle, edge(y), soft(y), t);
        const normal: Place = [Math.sin(t) / long, lean / long, Math.cos(t) / long];
        return to.corner(
          [at[0], y, at[1]],
          normal,
          paint,
          edge(y) + soft(y) * (t - angle),
          y - tower.foot,
          tower.top - tower.foot,
        );
      });
    });
    for (let j = 0; j + 1 < rows.length; j++)
      for (let i = 0; i < parts; i++) {
        const [a, b, c, d] = [
          rows[j]![i]!,
          rows[j]![i + 1]!,
          rows[j + 1]![i + 1]!,
          rows[j + 1]![i]!,
        ];
        to.triangle(a, b, c);
        to.triangle(a, c, d);
      }
  }
}

/** A point on the soft edge between the side at `angle` and the next one. */
function around(
  { at: [x, z] }: Tower,
  angle: number,
  edge: number,
  radius: number,
  t: number,
): Point {
  const [ox, oz] = [Math.sin(angle), Math.cos(angle)];
  const [ux, uz] = [oz, -ox];
  return [x + (ox + ux) * edge + Math.sin(t) * radius, z + (oz + uz) * edge + Math.cos(t) * radius];
}

/** Horns on the four corners of a tower, with the wall between them lower. */
export interface Crown {
  /** Height of the wall between the horns, and of their tips. */
  dip: number;
  tips: number;
  /** Width of a horn at a height. At its foot it is as wide as the wall is thick. */
  horn: (y: number) => number;
}

/** Up to here the horns belong to the sides. Above it they are round. */
export const capOf = ({ tips }: Crown) => tips - 0.06;

/** The upper edge of a side, from its left end to its right end. */
export function crownLine({ profile }: Tower, crown: Crown, detail: Detail): Point[] {
  const { dip, tips, horn } = crown;
  const inner = (y: number) => widthAt(profile, y) - horn(y);
  const cap = capOf(crown);
  const steps = detail === 0 ? [cap, tips - 0.35, tips - 0.75, dip + 0.12] : [cap, dip + 0.1];
  const left = steps.map((y): Point => [-inner(y), y]);
  return [
    ...left,
    ...(detail === 2 ? [] : [[-inner(dip) * 0.45, dip + 0.015] as Point]),
    ...(detail === 2 ? [] : [[inner(dip) * 0.45, dip + 0.015] as Point]),
    ...left.toReversed().map(([s, y]): Point => [-s, y]),
  ];
}

/** What is seen of the horns and the wall from within and from above. */
export function crownInside(
  to: Builder,
  tower: Tower,
  crown: Crown,
  line: Point[],
  paint: Paint,
  detail: Detail,
) {
  const { dip, tips, horn } = crown;
  const half = (y: number) => widthAt(tower.profile, y);
  const wide = half(dip) - horn(dip);
  const low = dip - 0.5;
  const cap = capOf(crown);
  for (let side = 0; side < 4; side++) {
    const face = sideOf(tower, side);
    // A ledge as deep as the wall, and the horns seen from within.
    line.slice(0, -1).forEach((p, i) => {
      const q = line[i + 1]!;
      to.quad(
        [
          face.at(p[0], p[1], 0),
          face.at(q[0], q[1], 0),
          face.at(q[0], q[1], -horn(q[1])),
          face.at(p[0], p[1], -horn(p[1])),
        ],
        paint,
      );
    });
    // Its back, down to a floor nobody sees from below.
    const back = (s: number, y: number) => face.at(s, y, -horn(Math.max(y, dip)));
    to.quad([back(wide, low), back(-wide, low), back(-wide, dip), back(wide, dip)], paint);
    // The rounded tip.
    const [x, , z] = face.at(half(cap) - horn(cap) / 2, cap, -horn(cap) / 2);
    const tip: [number, number][] = [
      [horn(cap) * 0.56, cap - 0.01],
      [horn(cap) * 0.38, tips - 0.02],
      [0, tips],
    ];
    turnedBody(to, [x, z], tip, detail === 0 ? 8 : 4, paint, { turn: Math.PI / 4 - tower.turn });
  }
  const corners = [0, 1, 2, 3].map((side) => sideOf(tower, side).at(wide, low, -horn(dip)));
  to.quad(corners as [Place, Place, Place, Place], paint);
}
