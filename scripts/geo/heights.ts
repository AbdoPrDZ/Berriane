// How high the houses are, where they stand on the slope, and how high their terraces lie.

import { chanceOf, seedOf } from "../../ui/src/core/chance.ts";
import type { Ground } from "../../ui/src/core/ground.ts";
import { AIR, ROAD, STREET, type House, type Quarter } from "../../ui/src/core/houses.ts";
import {
  areaOf,
  centreOf,
  distance,
  inside,
  pointsOn,
  signedArea,
  type Point,
} from "../../ui/src/core/shapes.ts";
import type { Corrections } from "../../ui/src/data/schemas.ts";
import type { StreetMap } from "../../ui/src/core/streets.ts";
import type { Plot } from "./plots.ts";
import type { QuarterPlot } from "./quarters.ts";

/** Shares of houses with one and two levels. The others have three. The usual house has two and a terrace. */
const ONE = 0.1;
const TWO = 0.72;

export function raise(plots: Plot[], ground: Ground, corrections: Corrections): House[] {
  const known = corrections.houses.map((one) => {
    const plot = plots.findIndex(({ ring }) => inside(one.at, ring));
    if (plot < 0) throw new Error(`No house stands at ${one.at.join(", ")}`);
    return { ...one, plot };
  });
  return plots.map(({ ring, beside, open, real }, i) => {
    const chance = chanceOf(seedOf(...centreOf(ring), 1));
    const own = known.find(({ plot }) => plot === i);
    const share = chance();
    // The smallest plots are rooms at the back of others.
    const levels = own?.levels ?? (share < ONE || areaOf(ring) < 30 ? 1 : share < TWO ? 2 : 3);
    const storey = 2.9 + 0.45 * chance();
    const parapet = 0.85 + 0.6 * chance() ** 2;
    const heights = pointsOn([...ring, ring[0]!], 2).map(([x, z]) => ground.at(x, z));
    const door = frontOf(ring, open);
    const floor = ground.at(...door) + 0.12;
    const roof = own?.top ? own.top - parapet : floor + levels * storey;
    return {
      ring,
      beside: beside.map((plot, k) => (plot >= 0 ? plot : open[k] ? STREET : AIR)),
      foot: Math.min(floor, ...heights) - 0.5,
      floor,
      roof,
      top: roof + parapet,
      levels,
      sure: real,
    };
  });
}

/**
 * How many levels the houses outside the ksar have, as shares of one, two and three. The rest has four. The videos of the roads
 * show two and three levels in the middle of the town, the aerial view short shadows at its edge.
 */
const LEVELS = { road: [0.06, 0.52, 0.93], town: [0.14, 0.72, 0.98], edge: [0.42, 0.92, 1] };
/** Metres from the middle of the ksar to the edge of the dense town. */
const TOWN = 1500;

export function raiseQuarters(
  plots: QuarterPlot[],
  ground: Ground,
  map: StreetMap,
  zoneOf: (at: Point) => Quarter["zone"],
): Quarter[] {
  return plots.map(({ ring, beside, open, real, kind }) => {
    const middle = centreOf(ring);
    const chance = chanceOf(seedOf(...middle, 3));
    const area = areaOf(ring);
    const front = ring.map((a, k) => {
      if (beside[k]! >= 0) return beside[k]!;
      if (!open[k]) return AIR;
      const b = ring[(k + 1) % ring.length]!;
      const near = map.nearest([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], 14)?.street.kind;
      return near === "main" || near === "road" ? ROAD : STREET;
    });
    const share = chance();
    const [one, two, three] = front.includes(ROAD)
      ? LEVELS.road
      : Math.hypot(...middle) < TOWN
        ? LEVELS.town
        : LEVELS.edge;
    const rule = share < one! || area < 40 ? 1 : share < two! ? 2 : share < three! ? 3 : 4;
    // Halls of mosques and workshops are one high room, schools have two floors.
    const levels = kind === "house" ? rule : area > 700 || share < 0.4 ? 1 : 2;
    const storey =
      kind === "house"
        ? 3 + 0.35 * chance()
        : levels > 1
          ? 3.5
          : 4.2 + 2.2 * Math.min(1, area / 1200);
    const parapet = 0.7 + 0.5 * chance();
    const heights = pointsOn([...ring, ring[0]!], 4).map(([x, z]) => ground.at(x, z));
    const door = ground.at(...frontOf(ring, open));
    // On a slope the ground floor stands above the ground where that lies lowest.
    const floor = Math.max(door, door * 0.6 + Math.max(...heights) * 0.4) + 0.15;
    const roof = floor + levels * storey;
    return {
      ring,
      beside: front,
      // Far away the ground is drawn with few points, and must not show the foot of a house.
      foot: Math.min(floor, ...heights) - 2,
      floor,
      roof,
      top: roof + parapet,
      levels,
      sure: real,
      kind,
      zone: zoneOf(middle),
    };
  });
}

/** The middle of the longest stretch on a street. */
export function frontOf(ring: Point[], open: boolean[]): Point {
  let best: Point = ring[0]!;
  let most = 0;
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length]!;
    const long = open[i] ? distance(a, b) : 0;
    if (long > most) [most, best] = [long, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]];
  });
  return best;
}

/** All outlines run the same way round, with corners in steps that can be stored. */
export function tidied<P extends Plot>(plots: P[]): P[] {
  const stored = (v: number) => Math.round(Math.round(v / 0.02) * 2) / 100;
  return plots.map((plot) => {
    const ring = plot.ring.map(([x, z]): Point => [stored(x), stored(z)]);
    if (signedArea(ring) > 0) return { ...plot, ring };
    // Backwards, the stretch behind a corner becomes the one before it.
    const turned = <T>(list: T[]) => [...list.slice(0, -1).reverse(), list.at(-1)!];
    return {
      ...plot,
      ring: ring.reverse(),
      beside: turned(plot.beside),
      open: turned(plot.open),
    };
  });
}
