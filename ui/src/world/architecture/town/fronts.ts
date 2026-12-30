// The houses outside the ksar as they are seen from the street before them: openings with doors, shutters and bars, upper floors
// that stand out over the road, terraces with a parapet. Everything lies where the simple form draws it.

import type { Quarter } from "../../../core/houses.ts";
import { proofOfHouse } from "../../../core/proof.ts";
import { cornersOf, type Point } from "../../../core/shapes.ts";
import { Builder, colour, lighter, mixed, type Paint, type Solid } from "../../shapes/builder.ts";
import { barred, canopy, door, glazed, roller, shutters, surround } from "../../shapes/joinery.ts";
import {
  block,
  fill,
  panel,
  prism,
  shapeOf,
  straight,
  wall as masonry,
  type Band,
  type Face,
  type Opening,
} from "../../shapes/masonry.ts";
import { drawStair, parapet, SOFT } from "../ksar/draw.ts";
import { BAY, holeAt, metalOf, SIDE, VARIANTS, type Hole } from "./bays.ts";
import { planOf, type Plan, type Wall } from "./rules.ts";
import { moved } from "./simple.ts";

type Heights = (x: number, z: number) => number;

const IRON: Paint = { colour: colour("#4c4a47"), layer: "metal" };
const CONCRETE: Paint = { colour: colour("#a89d8e"), layer: "worn", worn: 0.5 };
const STEP: Paint = { colour: colour("#b3a084"), layer: "worn", worn: 0.4 };
const EDGE: Paint = { colour: colour("#dcd3c0"), layer: "render", worn: 0.2 };
const AWNING: Paint = { colour: colour("#b9a98c"), layer: "metal" };
const CASE: Paint = { colour: colour("#d2cfc6"), layer: "metal" };
const GRILLE: Paint = { colour: colour("#5d5c58"), layer: "metal" };
const DEEP = 0.16;

export function drawFronts(
  which: readonly number[],
  houses: readonly Quarter[],
  land: Heights,
): Solid {
  const to = new Builder();
  for (const i of which) {
    to.begin(i);
    to.proof = proofOfHouse(houses[i]!);
    drawHouse(to, houses[i]!, houses, land);
  }
  return to.finish();
}

function drawHouse(to: Builder, house: Quarter, all: readonly Quarter[], land: Heights) {
  const { ring, foot, floor, roof, top } = house;
  const plan = planOf(house, all);
  const paint: Paint = { colour: plan.wall, layer: plan.bare ? "worn" : "render", worn: plan.worn };
  const edge = top - SOFT;
  const { jetty, storey } = plan;
  let outline = cornersOf(ring);
  plan.walls.forEach((wall, i) => {
    const { a, b, low, blank } = wall;
    if (blank) {
      // The edge of the neighbour is rounded off, so the wall begins a little deeper.
      const from = Math.max(foot, low - SOFT * 1.5);
      to.upright(a, b, from, edge, paint, { foot: floor, tall: top - floor });
      return;
    }
    if (jetty?.wall !== i) {
      drawWall(to, straight(a, b, edge, land), wall, house, plan, paint, [0, house.levels]);
      return;
    }
    // The upper floors rest on a slab of concrete that comes out of the wall.
    const under = floor + storey;
    const [c, d] = moved(wall, jetty.out);
    drawWall(to, straight(a, b, under, land), wall, house, plan, paint, [0, 1]);
    const upper = straight(c, d, edge, () => under + 0.5);
    drawWall(to, upper, wall, house, plan, paint, [1, house.levels]);
    to.upright(a, c, under, edge, paint, { foot: floor, tall: top - floor });
    to.upright(d, b, under, edge, paint, { foot: floor, tall: top - floor });
    to.level([a, c, d, b], under, CONCRETE, true);
    outline = withJetty(outline, [a, c, d, b]) ?? outline;
  });

  const inside: Paint = {
    ...paint,
    colour: mixed(plan.wall, plan.roof, 0.3),
    worn: plan.worn * 0.6,
  };
  const terrace = parapet(to, outline, house, paint, inside, true);
  if (!terrace) return;
  to.level(terrace, roof, { colour: plan.roof, layer: "worn", worn: plan.worn });
  if (plan.stair) drawStair(to, plan.stair, roof, plan.roof, paint, 0);
  if (plan.unfinished) for (const at of terrace.filter((_, i) => i < 5)) pillar(to, at, house);
}

/** The outline of the roof with the part that stands out over the road. */
function withJetty(ring: Point[], [a, c, d, b]: [Point, Point, Point, Point]): Point[] | undefined {
  const near = (p: Point, q: Point) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.06;
  const i = ring.findIndex((p) => near(p, a));
  if (i < 0 || !near(ring[(i + 1) % ring.length]!, b)) return undefined;
  return [...ring.slice(0, i + 1), c, d, ...ring.slice(i + 1)];
}

/** A wall on a street or in the open, with the openings of some of its storeys. */
function drawWall(
  to: Builder,
  face: Face,
  wall: Wall,
  { floor, levels }: Quarter,
  { storey, variant }: Plan,
  paint: Paint,
  [from, until]: [number, number],
) {
  const { bays, first, side, long } = wall;
  const { foot, paint: painted, wood } = VARIANTS[variant]!;
  const share = long / bays;
  const holes: { hole: Hole; opening: Opening & { deep: number }; level: number }[] = [];
  for (let level = from; level < until; level++)
    for (let k = 0; k < bays; k++) {
      const hole = holeAt(first + k, level, side, variant);
      if (!hole) continue;
      const at = (k + 0.5) * share;
      const wide = Math.min((hole.wide * share) / BAY, share - 0.3);
      const base = floor + level * storey;
      let [low, high] = [base + hole.low, base + hole.high];
      if (level === 0) {
        const ground = Math.max(face.foot(at - wide / 2), face.foot(at + wide / 2));
        if (hole.low < 0) {
          // Its sill lies a little above the street, wherever the street runs along the wall.
          low = ground + 0.1;
          high = Math.max(high, low + Math.min(2.02, hole.high));
          if (low < base - 0.6) high = Math.min(high, low + hole.high + 0.6);
        } else if (low < ground + 0.9) continue;
      }
      if (high > Math.min(base + storey - 0.2, face.top - 0.3) || high - low < 0.3) continue;
      holes.push({ hole, opening: { at, wide, low, high, deep: DEEP }, level });
    }

  const bands: Band[] = [{ to: face.top, paint }];
  // The painted foot belongs to the street.
  if (foot && from === 0 && side !== SIDE.back)
    bands.unshift({
      to: floor + foot,
      paint: { ...paint, colour: mixed(paint.colour, colour(painted), 0.7) },
    });
  const lowest = Math.max(face.foot(0), face.foot(long));
  masonry(
    to,
    face,
    lowest > floor + foot - 0.1 ? bands.slice(-1) : bands,
    holes.map(({ opening }) => opening),
  );
  if (levels > 1 && variant % 2 === 0)
    for (let level = Math.max(1, from); level < until; level++) {
      const y = floor + level * storey;
      block(to, face, [0, long], [y - 0.09, y + 0.05], [0, 0.05], paint, ["over", "under"]);
    }
  for (const { hole, opening, level } of holes)
    drawHole(to, face, hole, opening, {
      wood: colour(wood),
      framed: variant === 2 || variant === 4,
      busy: side === SIDE.road,
      upstairs: level > 0,
      room: share / 2,
    });
}

function drawHole(
  to: Builder,
  face: Face,
  { kind, lot }: Hole,
  opening: Opening & { deep: number },
  about: { wood: Paint["colour"]; framed: boolean; busy: boolean; upstairs: boolean; room: number },
) {
  const { at, wide, low, high } = opening;
  const [s0, s1] = [at - wide / 2, at + wide / 2];
  const metal: Paint = { colour: metalOf(lot), layer: "metal", worn: 0.4 };
  if (kind === "door" || kind === "gate" || kind === "shop") {
    if (kind === "shop") {
      roller(to, face, opening, metal, 0);
      block(to, face, [s0 - 0.06, s1 + 0.06], [high, high + 0.26], [0, 0.2], CASE);
      if (lot * 97 - Math.floor(lot * 97) < 0.3)
        canopy(to, face, { at, wide: wide + 0.5, y: high + 0.42, deep: 1.15 }, AWNING, 0);
    } else
      door(to, face, opening, metal, 0, {
        leaves: kind === "gate" || wide > 1.15 ? 2 : 1,
        boards: false,
      });
    const rise = low - Math.min(face.foot(s0), face.foot(s1));
    if (kind === "door" && rise > 0.06)
      block(to, face, [s0 - 0.12, s1 + 0.12], [low - rise - 0.3, low], [0, 0.32], STEP);
    fill(to, face, shapeOf({ ...opening, low: low - 0.2, high: low }, 2), STEP);
    return;
  }
  if (about.framed) surround(to, face, opening, 0.09, EDGE, 0);
  if (kind === "shutters")
    shutters(to, face, opening, { colour: about.wood, layer: "wood" }, 0, {
      out: -opening.deep * 0.8,
      slat: 0.1,
    });
  else if (kind === "small" || lot < 0.55 || !about.upstairs) barred(to, face, opening, IRON, 0);
  else glazed(to, face, opening, { colour: about.wood, layer: "wood" }, 0);
  if (kind === "small") return;
  block(to, face, [s0 - 0.08, s1 + 0.08], [low - 0.07, low], [0, 0.08], EDGE);
  // A cooler hangs beside some windows, as in every street of the videos.
  const [c0, c1] = [s1 + 0.12, Math.min(s1 + 0.9, at + about.room - 0.06)];
  if (about.upstairs && c1 - c0 > 0.55 && lot > 0.62 && lot < (about.busy ? 0.86 : 0.74)) {
    const y = low + 0.1;
    block(to, face, [c0, c1], [y, y + 0.55], [0.06, 0.34], CASE);
    panel(to, face, [c0 + 0.06, c1 - 0.22], [y + 0.06, y + 0.49], 0.345, GRILLE);
  }
}

/** A pillar of concrete with bare iron bars, for a storey that may still be built. */
function pillar(to: Builder, [x, z]: Point, { top }: Quarter) {
  const ring = (half: number, [mx, mz]: Point = [x, z]): Point[] => [
    [mx - half, mz - half],
    [mx + half, mz - half],
    [mx + half, mz + half],
    [mx - half, mz + half],
  ];
  const high = top + 0.35 + 0.3 * (Math.abs(Math.sin(x * 12.9 + z * 78.2)) % 1);
  prism(to, ring(0.14), top - 1, high, { ...CONCRETE, colour: lighter(CONCRETE.colour, 0.95) });
  const rust: Paint = { colour: colour("#6e5040"), layer: "metal" };
  for (const corner of ring(0.1)) prism(to, ring(0.012, corner), high, high + 0.75, rust);
}
