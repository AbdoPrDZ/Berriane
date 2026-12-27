// The market street: shop fronts on the houses beside it, a passage under a house, and mats of reed over the street.
//
// The photographs show what the shops look like, but not where along the street each picture was taken. So the kinds, the
// colours and the paving are true, and their order is made up. No sign carries a text.

import { chanceOf, pick, seedOf } from "../../core/chance.ts";
import { STREET } from "../../core/houses.ts";
import { distance, nearestOn, type Point } from "../../core/shapes.ts";
import { flatRoof, otherSide } from "../shapes/building.ts";
import { colour, type Builder, type Paint, type Place } from "../shapes/builder.ts";
import { barred, door, roller, surround } from "../shapes/joinery.ts";
import { block, straight, wall, type Detail, type Face, type Opening } from "../shapes/masonry.ts";
import type { Sites } from "../../core/sites.ts";
import type { Make } from "./landmark.ts";

const plaster = (hex: string): Paint => ({ colour: colour(hex), layer: "render", worn: 0.6 });
/** Yellow first of all, then pink and sand. */
const FRONTS = ["#d4b27a", "#d9bb86", "#cfa67e", "#cb9c84", "#d8c09a"].map(plaster);
const FOOT: Paint = { colour: colour("#8d8074"), layer: "render", worn: 0.5 };
const STEP: Paint = { colour: colour("#c2b6a4"), layer: "worn" };
const metal = (hex: string): Paint => ({ colour: colour(hex), layer: "metal", worn: 0.4 });
const SHUTTERS = ["#71879a", "#94948f", "#6b7f6d", "#7a9b96", "#83888a", "#a09583"].map(metal);
const DOORS = ["#7f8d95", "#66796a", "#828484", "#6f5a48"].map(metal);
const SIGNS = ["#c9c3a4", "#a9bcc4", "#d6d2c6"].map(metal);
const REED: Paint = { colour: colour("#b89a6c"), layer: "wood" };
const POLE: Paint = { colour: colour("#6b563c"), layer: "wood" };
const ROOF: Paint = { colour: colour("#b9a48a"), layer: "worn", worn: 0.3 };
const FRAME: Paint = { colour: colour("#e4ddce"), layer: "render" };

/** Metres that a shop front reaches up from the street. */
const HIGH = 3.3;
/** How far the plaster of a shop front stands out from the house. */
const OUT = 0.1;
/** The passage: where it begins and ends, south of the middle of the map. */
const PASSAGE = { from: 8.4, to: 16.6 };
const MATS = [-49, -17];

type Kind = "shop" | "gate" | "door" | "plain";
interface Bay {
  kind: Kind;
  opening?: Opening;
  paint: Paint;
  sign?: Paint | undefined;
}
interface Front {
  face: Face;
  high: number;
  paint: Paint;
  bays: Bay[];
}

/** The long sides of the street. */
const sidesOf = (sites: Sites): [Point, Point][] => {
  const edge = sites["market-street"]![0]!.shape[0]!;
  return edge
    .map((a, i): [Point, Point] => [a, edge[(i + 1) % edge.length]!])
    .filter(([a, b]) => distance(a, b) > 5.6);
};

/** Whether a wall stands along the street. */
const isBeside = (sides: [Point, Point][], a: Point, b: Point) => {
  const middle: Point = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  return sides.some(([p, q]) => [a, middle, b].every((at) => nearestOn(at, p, q).far <= 0.5));
};

/** How high the shops reach on a wall. On all walls that are not beside the street this is 0. */
export const shopsBeside = (sites: Sites) => {
  const sides = sidesOf(sites);
  return (a: Point, b: Point) => (isBeside(sides, a, b) ? HIGH + 0.3 : 0);
};

export const marketStreet: Make = (ground, sites, houses) => {
  const land = (x: number, z: number) => ground.at(x, z);
  const sides = sidesOf(sites);

  const fronts: Front[] = houses.flatMap((house) =>
    house.ring.flatMap((a, i): Front[] => {
      const b = house.ring[(i + 1) % house.ring.length]!;
      if (house.beside[i] !== STREET || distance(a, b) < 1.4) return [];
      const middle: Point = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      if (!isBeside(sides, a, b)) return [];
      const own = straight(a, b, house.top, land);
      const outer = straight(
        flat(own.at(0, 0, OUT)),
        flat(own.at(own.long, 0, OUT)),
        house.top,
        land,
      );
      const highest = Math.max(own.foot(0), own.foot(own.long));
      const high = Math.min(highest + HIGH, house.top - 0.4);
      if (high - highest < 2.6) return [];
      const chance = chanceOf(seedOf(...middle, 7));
      const count = Math.max(1, Math.round(own.long / 3));
      const bays = Array.from({ length: count }, (_, k): Bay => {
        const at = (own.long * (k + 0.5)) / count;
        const room = own.long / count;
        const [lot, lot2, lot3, tint] = [chance(), chance(), chance(), chance()];
        const [, , z] = outer.at(at, 0, 0);
        const blocked = [PASSAGE.from, PASSAGE.to].some(
          (end) => Math.abs(z - end) < room / 2 + 0.4,
        );
        const kind: Kind =
          blocked || room < 1.7
            ? "plain"
            : lot < 0.56
              ? "shop"
              : lot < 0.76
                ? "gate"
                : lot < 0.9
                  ? "door"
                  : "plain";
        if (kind === "plain") return { kind, paint: FOOT };
        const wide = kind === "door" ? 0.95 : Math.min(room - 0.6, 1.5 + lot2 * 0.9);
        const low = outer.foot(at) + 0.14;
        return {
          kind,
          paint: pick(kind === "shop" ? SHUTTERS : DOORS, tint),
          opening: {
            at,
            wide,
            low,
            high: Math.min(high - 0.3, low + (kind === "door" ? 2.05 : 2.3 + lot3 * 0.25)),
            deep: OUT - 0.015,
          },
          sign: kind === "shop" && lot3 > 0.68 ? pick(SIGNS, lot2) : undefined,
        };
      });
      const paint = pick(FRONTS, Math.sqrt(chance()) * 0.999);
      return [{ face: outer, high, paint, bays }];
    }),
  );

  // --- The house over the street
  const across = (z: number): [Point, Point] => {
    const at = sides
      .flatMap(([a, b]): Point[] => {
        if (a[1] > z === b[1] > z) return [];
        return [[a[0] + ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]), z]];
      })
      .toSorted((a, b) => a[0] - b[0]);
    return [at[0]!, at.at(-1)!];
  };
  const [nw, ne] = across(PASSAGE.from);
  const [sw, se] = across(PASSAGE.to);
  const middle: Point = [(nw[0] + se[0]) / 2, (nw[1] + se[1]) / 2];
  const base = land(...middle);
  const [ceiling, top] = [base + 3.75, base + 7.3];
  const north = straight(nw, ne, top, land);
  const south = straight(se, sw, top, land);
  const archOf = (face: Face): Opening => ({
    at: face.long / 2,
    wide: face.long - 0.9,
    low: face.foot(face.long / 2) - 0.4,
    high: base + 3.45,
    arch: 0.95,
    deep: 0.45,
  });
  const pillar = (face: Face, s0: number, s1: number) => ({
    ring: [
      flat(face.at(s0, 0, 0)),
      flat(face.at(s1, 0, 0)),
      flat(face.at(s1, 0, -0.45)),
      flat(face.at(s0, 0, -0.45)),
    ],
    low: base - 1.5,
    high: top,
  });

  return {
    draw(to, detail) {
      if (detail < 2) for (const front of fronts) shops(to, front, detail);

      const paint = FRONTS[1]!;
      for (const face of [north, south]) {
        const arch = archOf(face);
        const window: Opening = {
          at: face.long / 2,
          wide: 0.85,
          low: ceiling + 0.95,
          high: ceiling + 2.05,
          deep: 0.2,
        };
        wall(to, face, [{ to: top, paint }], detail === 2 ? [arch] : [arch, window], detail);
        if (detail === 2) continue;
        barred(to, face, window, DOORS[2]!, detail);
        surround(to, face, window, 0.09, FRAME, detail);
        wall(
          to,
          otherSide(face, 0.45, ceiling),
          [{ to: ceiling, paint: { ...paint, covered: true } }],
          [{ ...arch, deep: 0 }],
          detail,
        );
      }
      const ring = [nw, ne, se, sw];
      to.level(ring, ceiling, { ...paint, covered: true }, true);
      to.upright(ne, se, ceiling, top, paint);
      to.upright(sw, nw, ceiling, top, paint);
      flatRoof(to, ring, top - 0.7, top, { wall: paint, floor: ROOF });
      if (detail === 0) {
        // Beams under the ceiling, from wall to wall.
        const inner = straight(sw, nw, top, land);
        for (let s = 0.9; s < inner.long - 0.6; s += 0.72)
          block(to, inner, [s, s + 0.14], [ceiling - 0.2, ceiling], [-north.long, 0], {
            ...POLE,
            covered: true,
          });
      }

      if (detail < 2) for (const z of MATS) mat(to, across(z - 1.9), across(z + 1.9), land, detail);
    },
    barriers: [
      pillar(north, 0, 0.45),
      pillar(north, north.long - 0.45, north.long),
      pillar(south, 0, 0.45),
      pillar(south, south.long - 0.45, south.long),
    ],
    marks: [
      { at: north.at(north.long / 2, base + 4.1, 0.1), about: 0 },
      { at: [across(-32)[0][0] + 0.3, land(...across(-32)[0]) + 2.9, -32], about: 1 },
    ],
    views: [
      {
        eye: [middle[0] - 0.9, land(middle[0] - 0.9, -26) + 1.7, -26],
        to: [middle[0], base + 2.5, PASSAGE.from],
      },
    ],
  };
};

const flat = ([x, , z]: Place): Point => [x, z];

/** The ground floor of one house: plaster with a dark foot, and what closes its openings. */
function shops(to: Builder, { face, high, paint, bays }: Front, detail: Detail) {
  const openings = bays.flatMap(({ opening }) => (opening ? [opening] : []));
  const own: Face = { ...face, top: high };
  wall(
    to,
    own,
    [
      { to: (s) => face.foot(s) + 0.9, paint: FOOT },
      { to: high, paint },
    ],
    openings,
    detail,
  );
  // The plaster ends in a small step.
  const at = (s: number, y: number, out: number) => face.at(s, y, out);
  const { long } = face;
  to.quad([at(long, high, 0), at(0, high, 0), at(0, high, -OUT), at(long, high, -OUT)], paint);
  const [f0, f1] = [face.foot(0) - 0.3, face.foot(long) - 0.3];
  to.quad([at(0, f0, 0), at(0, f0, -OUT), at(0, high, -OUT), at(0, high, 0)], paint);
  to.quad([at(long, f1, -OUT), at(long, f1, 0), at(long, high, 0), at(long, high, -OUT)], paint);
  for (const { kind, opening, paint: own, sign } of bays) {
    if (!opening) continue;
    if (kind === "shop") roller(to, face, opening, own, detail);
    else door(to, face, opening, own, detail, { leaves: kind === "gate" ? 4 : 1, boards: false });
    const { at: s, wide, low, high: over } = opening;
    if (detail) continue;
    block(
      to,
      face,
      [s - wide / 2 - 0.08, s + wide / 2 + 0.08],
      [low - 0.3, low],
      [-0.02, kind === "door" ? 0.26 : 0.16],
      STEP,
    );
    if (sign)
      block(to, face, [s - wide * 0.4, s + wide * 0.4], [over + 0.12, over + 0.5], [0, 0.09], sign);
  }
}

/** A mat of reed that hangs between the houses and gives shade. */
function mat(
  to: Builder,
  [a, b]: [Point, Point],
  [d, c]: [Point, Point],
  land: (x: number, z: number) => number,
  detail: Detail,
) {
  const chance = chanceOf(65);
  const base = land((a[0] + c[0]) / 2, (a[1] + c[1]) / 2) + 3.5;
  const at = (u: number, v: number, lift = 0): Place => {
    const [x0, z0] = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
    const [x1, z1] = [d[0] + (c[0] - d[0]) * u, d[1] + (c[1] - d[1]) * u];
    const sag = 0.42 * 4 * u * (1 - u) * (0.75 + 0.25 * Math.sin(v * 9));
    return [x0 + (x1 - x0) * v, base - sag + lift, z0 + (z1 - z0) * v];
  };
  const stick = (p: Place, q: Place, wide: number, paint: Paint) => {
    const long = Math.hypot(q[0] - p[0], q[2] - p[2]) || 1;
    const [nx, nz] = [(-(q[2] - p[2]) / long) * wide, ((q[0] - p[0]) / long) * wide];
    const four: [Place, Place, Place, Place] = [
      [p[0] - nx, p[1], p[2] - nz],
      [q[0] - nx, q[1], q[2] - nz],
      [q[0] + nx, q[1], q[2] + nz],
      [p[0] + nx, p[1], p[2] + nz],
    ];
    to.quad(four, paint);
    to.quad([four[3], four[2], four[1], four[0]], paint);
  };
  for (const v of [0.04, 0.35, 0.66, 0.97])
    for (let i = 0; i < 5; i++) stick(at(i / 5, v, -0.03), at((i + 1) / 5, v, -0.03), 0.035, POLE);
  const count = detail ? 40 : 170;
  for (let i = 0; i < count; i++) {
    const [u, turn, from, reach] = [chance(), chance(), chance(), chance()];
    const lean = (turn - 0.5) * 0.24;
    const v0 = from * 0.45 - 0.05;
    const v1 = Math.min(1.08, v0 + 0.45 + reach * 0.3);
    const keep = (value: number) => Math.min(0.99, Math.max(0.01, value));
    stick(
      at(keep(u - lean), v0, chance() * 0.05),
      at(keep(u + lean), v1, chance() * 0.05),
      detail ? 0.05 : 0.018,
      REED,
    );
  }
}
