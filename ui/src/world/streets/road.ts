// What stands along the main roads: red and white kerbs, lamps, traffic islands, and the white paint on the trunks of palms.
// The photograph of 2016 and the videos of the main road show all of them. Where each lamp and each kerb ends follows a rule.

import { circle, turnedBody } from "../shapes/masonry.ts";
import { besideLine, finer } from "../shapes/stones.ts";
import { Builder, colour, type Paint, type Place, type Solid } from "../shapes/builder.ts";
import type { Ground } from "../../core/ground.ts";
import { PALMS, type Plant } from "../../core/plants.ts";
import { inside, meets, pointsOn, type Point } from "../../core/shapes.ts";
import { StreetMap, type Street } from "../../core/streets.ts";
import type { Barrier } from "../../core/walls.ts";

const RED: Paint = { colour: colour("#8f5a50"), layer: "render", worn: 0.7 };
const WHITE: Paint = { colour: colour("#d3ccbd"), layer: "render", worn: 0.7 };
const PAVED: Paint = { colour: colour("#b5a48c"), layer: "worn", worn: 0.4 };
const GREEN: Paint = { colour: colour("#3c5a4c"), layer: "metal" };
const PALE: Paint = { colour: colour("#b9b7ae"), layer: "metal" };
const BLACK: Paint = { colour: colour("#2a2826"), layer: "metal" };
const LIME: Paint = { colour: colour("#dcd7ca"), layer: "render", worn: 0.5 };

const KERB = { long: 1, wide: 0.22, high: 0.16, least: 5 };
/** A road has kerbs and lamps where a house stands so near, in metres. */
const TOWN = 40;
/** Lamps with two arms stand on the strip between two carriageways, the others on the right side. */
const LAMPS = { every: 28, strip: [9, 24], least: 18, two: 9, one: 8 } as const;
/** Trunks so near to a main road are painted, up to this height. */
const PAINTED = { near: 12, high: 1.3 };
/** Metres along the side of the squares that are drawn at once. */
const TILE = 180;
/** Metres up to which kerbs and lamps are drawn. */
export const SEEN = { kerbs: 130, lamps: 420 };

export interface Lamp {
  at: Point;
  /** The way its arm points. A lamp with two arms has the other one opposite. */
  way: Point;
  arms: 1 | 2;
}
export interface Island {
  at: Point;
  radius: number;
}
export interface RoadInput {
  streets: Street[];
  islands: Island[];
  ground: Ground;
  /** The outlines of all houses. */
  houses: Point[][];
  plants: readonly Plant[];
}

/** Finds out whether houses stand near a place, and whether it lies in one. */
class Houses {
  private readonly cells = new Map<string, Point[][]>();
  constructor(rings: Point[][]) {
    for (const ring of rings) {
      const keys = new Set(ring.map((p) => this.key(p)));
      for (const key of keys) {
        const list = this.cells.get(key);
        if (list) list.push(ring);
        else this.cells.set(key, [ring]);
      }
    }
  }
  private key([x, z]: Point, i = 0, j = 0) {
    return `${Math.floor(x / TOWN) + i},${Math.floor(z / TOWN) + j}`;
  }
  private around(p: Point): Point[][] {
    const near = [-1, 0, 1];
    return near.flatMap((i) => near.flatMap((j) => this.cells.get(this.key(p, i, j)) ?? []));
  }
  near = (p: Point) =>
    this.around(p).some((ring) => ring.some(([x, z]) => Math.hypot(x - p[0], z - p[1]) < TOWN));
  covers = (p: Point) => this.around(p).some((ring) => inside(p, ring));
}

const isMain = ({ kind }: Street) => kind === "main";
const wayOf = (a: Point, b: Point): Point => {
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  return [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
};

/** Where the lamps stand. */
export function lampsOf({
  streets,
  houses,
  islands,
}: Omit<RoadInput, "ground" | "plants">): Lamp[] {
  const map = new StreetMap(streets);
  const town = new Houses(houses);
  // Not on the asphalt that was added between the lanes of a junction.
  const main = streets.filter((one) => isMain(one) && one.id.startsWith("osm/"));
  const lamps: Lamp[] = [];
  const isFree = (p: Point, least: number) =>
    map.clear(p, 12) > 0.3 &&
    !town.covers(p) &&
    lamps.every(({ at }) => Math.hypot(at[0] - p[0], at[1] - p[1]) >= least);
  const spots = main.flatMap((street) => {
    const line = pointsOn(street.line, 1);
    return line.flatMap((p, i) => {
      const next = line[i + 1];
      return next && i % LAMPS.every === 6 && town.near(p)
        ? [{ street, p, way: wayOf(p, next) }]
        : [];
    });
  });
  // The islands of a junction have none, and the strips come first: beside them no other lamp is needed.
  const strip = spots.flatMap(({ street, p, way }) => {
    // Traffic keeps to the right, so the other carriageway lies on the left.
    const left: Point = [way[1], -way[0]];
    let least = Infinity;
    for (const other of main) {
      if (other === street) continue;
      for (let i = 1; i < other.line.length; i++) {
        const [a, b] = [other.line[i - 1]!, other.line[i]!];
        const along = wayOf(a, b);
        if (Math.abs(along[0] * way[0] + along[1] * way[1]) < 0.94) continue;
        least = Math.min(least, meets(p, left, a, b) ?? Infinity);
      }
    }
    if (least < LAMPS.strip[0] || least > LAMPS.strip[1]) return [];
    const at: Point = [p[0] + (left[0] * least) / 2, p[1] + (left[1] * least) / 2];
    return [{ at, way: left, arms: 2 } satisfies Lamp];
  });
  for (const one of strip) if (isFree(one.at, LAMPS.least)) lamps.push(one);
  for (const { street, p, way } of spots) {
    const right: Point = [-way[1], way[0]];
    const out = street.width / 2 + 0.75;
    const at: Point = [p[0] + right[0] * out, p[1] + right[1] * out];
    if (islands.some((one) => Math.hypot(one.at[0] - at[0], one.at[1] - at[1]) < one.radius + 2))
      continue;
    if (isFree(at, LAMPS.least)) lamps.push({ at, way: [-right[0], -right[1]], arms: 1 });
  }
  return lamps;
}

/** A visitor walks around the posts. */
export const lampBarriers = (lamps: readonly Lamp[], ground: Ground): Barrier[] =>
  lamps.map(({ at }) => {
    const foot = ground.at(...at);
    return { ring: circle(at, 0.12, 4), low: foot - 0.5, high: foot + LAMPS.one };
  });

export interface RoadTile {
  kerbs: Solid;
  lamps: Solid;
}

export function drawRoad(input: RoadInput): RoadTile[] {
  const { streets, islands, ground, houses, plants } = input;
  const land = (x: number, z: number) => ground.at(x, z);
  const map = new StreetMap(streets);
  const town = new Houses(houses);
  const tiles = new Map<string, { kerbs: Builder; lamps: Builder }>();
  const tile = ([x, z]: Point) => {
    const key = `${Math.floor(x / TILE)},${Math.floor(z / TILE)}`;
    const known = tiles.get(key);
    if (known) return known;
    const one = { kerbs: new Builder(), lamps: new Builder() };
    tiles.set(key, one);
    return one;
  };

  /** One stone of a kerb: its front along the road, its upper side, and its back. */
  const stone = ([a, b, c, d]: [Point, Point, Point, Point], paint: Paint) => {
    const to = tile(a).kerbs;
    const at = ([x, z]: Point, by: number): Place => [x, land(x, z) + by, z];
    const { high } = KERB;
    to.quad([at(b, -0.15), at(a, -0.15), at(a, high), at(b, high)], paint);
    to.quad([at(b, high), at(a, high), at(d, high), at(c, high)], paint);
    to.quad([at(d, -0.15), at(c, -0.15), at(c, high), at(d, high)], paint);
  };
  for (const street of streets.filter(isMain)) {
    const line = finer(street.line, KERB.long);
    for (const side of [1, -1]) {
      const near = besideLine(line, (side * street.width) / 2, false);
      const far = besideLine(line, side * (street.width / 2 + KERB.wide), false);
      // Where lanes meet, a stone or two would be left over in the middle of the road.
      let run: [[Point, Point, Point, Point], Paint][] = [];
      const lay = () => {
        if (run.length >= KERB.least) for (const one of run) stone(...one);
        run = [];
      };
      for (let i = 0; i + 1 < line.length; i++) {
        const middle: Point = [
          (far[i]![0] + far[i + 1]![0]) / 2,
          (far[i]![1] + far[i + 1]![1]) / 2,
        ];
        if (!town.near(middle) || town.covers(middle)) {
          lay();
          continue;
        }
        // No kerb runs across the mouth of another street.
        if (
          map
            .near(middle, 12)
            .some((one) => one.street !== street && one.far < one.street.width / 2 + 0.3)
        ) {
          lay();
          continue;
        }
        const four: [Point, Point, Point, Point] =
          side > 0
            ? [near[i + 1]!, near[i]!, far[i]!, far[i + 1]!]
            : [near[i]!, near[i + 1]!, far[i + 1]!, far[i]!];
        run.push([four, i % 2 ? RED : WHITE]);
      }
      lay();
    }
  }

  for (const { at, radius } of islands) {
    const parts = Math.max(8, 2 * Math.round((Math.PI * radius) / KERB.long));
    const [outer, inner] = [circle(at, radius, parts), circle(at, radius - KERB.wide, parts)];
    outer.forEach((p, i) => {
      const k = (i + 1) % parts;
      stone([outer[k]!, p, inner[i]!, inner[k]!], i % 2 ? RED : WHITE);
    });
    const to = tile(at).kerbs;
    const middle: Place = [at[0], land(...at) + 0.2, at[1]];
    inner.forEach((p, i) => {
      const q = inner[(i + 1) % parts]!;
      const edge = ([x, z]: Point): Place => [x, land(x, z) + KERB.high - 0.02, z];
      to.quad([edge(q), edge(p), middle, middle], PAVED);
    });
  }

  for (const lamp of lampsOf(input)) post(tile(lamp.at).lamps, lamp, land(...lamp.at));

  // The trunks of palms along the road are painted white against insects and for drivers at night.
  for (const { at, kind, tall } of plants) {
    if (kind >= PALMS || tall < 2) continue;
    if (!map.near(at, PAINTED.near).some(({ street }) => isMain(street))) continue;
    if (!town.near(at)) continue;
    const foot = land(...at);
    const line: [number, number][] = [
      [0.27, foot - 0.1],
      [0.24, foot + PAINTED.high],
    ];
    turnedBody(tile(at).kerbs, at, line, 7, LIME);
  }
  return [...tiles.values()].map(({ kerbs, lamps }) => ({
    kerbs: kerbs.finish(),
    lamps: lamps.finish(),
  }));
}

function post(to: Builder, { at, way, arms }: Lamp, foot: number) {
  const high = arms === 2 ? LAMPS.two : LAMPS.one;
  const paint = arms === 2 ? GREEN : PALE;
  turnedBody(
    to,
    at,
    [
      [0.1, foot - 0.2],
      [0.09, foot + 1.25],
    ],
    6,
    arms === 2 ? GREEN : BLACK,
  );
  turnedBody(
    to,
    at,
    [
      [0.075, foot + 1.25],
      [0.05, foot + high],
    ],
    6,
    paint,
  );
  for (const side of arms === 2 ? [1, -1] : [1]) {
    const [ux, uz] = [way[0] * side, way[1] * side];
    /** `out` metres along the arm, `up` above the foot, `by` to its side. */
    const p = (out: number, up: number, by: number): Place => [
      at[0] + ux * out - uz * by,
      foot + up,
      at[1] + uz * out + ux * by,
    ];
    // The arm rises a little, and a curved brace carries it.
    bar(to, [p(0, high - 0.35, 0), p(0.8, high - 0.05, 0), p(1.5, high, 0)], 0.03, paint, p);
    if (arms === 2)
      bar(
        to,
        [p(0.05, high - 1.1, 0), p(0.35, high - 0.6, 0), p(0.8, high - 0.1, 0)],
        0.018,
        paint,
        p,
      );
    // The head hangs over the road.
    const [w, y] = [0.13, high - 0.02];
    const ring = [
      p(1.4, y, -w),
      p(1.4, y, w),
      p(2.1, y + 0.05, w * 0.7),
      p(2.1, y + 0.05, -w * 0.7),
    ];
    const upper = ring.map(([x, h, z]): Place => [x, h + 0.14, z]);
    ring.forEach((a, i) => {
      const k = (i + 1) % 4;
      to.quad([a, ring[k]!, upper[k]!, upper[i]!], BLACK);
    });
    to.quad([upper[0]!, upper[1]!, upper[2]!, upper[3]!], BLACK);
    to.quad([ring[3]!, ring[2]!, ring[1]!, ring[0]!], WHITE);
  }
}

/** A thin bar through some places. It has two sides upright and two level ones. */
function bar(
  to: Builder,
  places: Place[],
  thick: number,
  paint: Paint,
  frame: (out: number, up: number, by: number) => Place,
) {
  const [o, s] = [frame(0, 0, 0), frame(0, 0, thick)];
  const [bx, bz] = [s[0] - o[0], s[2] - o[2]];
  const at = ([x, y, z]: Place, side: number, up: number): Place => [
    x + bx * side,
    y + thick * up,
    z + bz * side,
  ];
  for (let i = 0; i + 1 < places.length; i++) {
    const [a, b] = [places[i]!, places[i + 1]!];
    to.quad([at(a, 1, -1), at(b, 1, -1), at(b, 1, 1), at(a, 1, 1)], paint);
    to.quad([at(b, -1, -1), at(a, -1, -1), at(a, -1, 1), at(b, -1, 1)], paint);
    to.quad([at(a, 1, 1), at(b, 1, 1), at(b, -1, 1), at(a, -1, 1)], paint);
    to.quad([at(b, 1, -1), at(a, 1, -1), at(a, -1, -1), at(b, -1, -1)], paint);
  }
}
