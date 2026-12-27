import { describe, expect, it } from "vitest";
import { centreOf, distance, inside, pointsOn, type Point } from "../../ui/src/core/shapes.ts";
import { flightsOf } from "../../ui/src/core/stairs.ts";
import { Paths, RADIUS, type Walker } from "../../ui/src/core/walk.ts";
import { Walls } from "../../ui/src/core/walls.ts";
import { obstaclesOf } from "../../ui/src/world/obstacles.ts";
import { ground, ksar, open, outside, streetMap, streets, town, islands } from "../support/town.ts";

const { barriers, floors } = obstaclesOf(town, outside, { streets, ring: ksar, islands });
const walls = new Walls(barriers);
const paths = new Paths(ground, walls, floors);
const body = (foot: number) => ({ low: foot + 0.3, high: foot + 1.8 });
const inKsar = streets.filter(({ line }) => line.every((p) => inside(p, ksar)));

/** Goes straight to a place as fast as a running visitor on a slow computer. Says how near it came. */
function goTo(from: Walker, to: Point, near: number, step = 0.2) {
  let walker = from;
  let drop = 0;
  for (let i = 0; i < 80; i++) {
    const far = distance([walker.x, walker.z], to);
    if (far <= near) break;
    const share = Math.min(1, step / far);
    const next = paths.walk(walker, (to[0] - walker.x) * share, (to[1] - walker.z) * share);
    drop = Math.max(drop, walker.foot - next.foot);
    walker = next;
  }
  return { walker, far: distance([walker.x, walker.z], to), drop };
}

/** The nearest free place to a point. */
const freeNear = ([x, z]: Point): Point => {
  for (let far = 0; far < 1.2; far += 0.1)
    for (let turn = 0; turn < 6.28; turn += 0.4) {
      const p: Point = [x + Math.cos(turn) * far, z + Math.sin(turn) * far];
      if (paths.isFree(p)) return p;
    }
  throw new Error(`Nobody can stand near ${x}, ${z}`);
};

describe("a visitor", () => {
  it("walks every street of the ksar from end to end, in both directions", () => {
    expect(inKsar.length).toBeGreaterThan(400);
    for (const { id, line } of inKsar) {
      // Passages that were added by rule run along walls, so their middle is not always free.
      const near = id.startsWith("passage/") ? 0.85 : 0.35;
      for (const way of [line, line.toReversed()]) {
        const points = pointsOn(way, 1);
        let walker = paths.stand(freeNear(points[0]!));
        for (const p of points) {
          const step = goTo(walker, p, near);
          expect(step.far, `${id} at ${p.join()}`).toBeLessThanOrEqual(near + 0.05);
          expect(step.drop, `${id} falls at ${p.join()}`).toBeLessThan(0.6);
          walker = step.walker;
        }
      }
    }
  });

  it("never stands inside of a house, not even of one between four others", () => {
    const houses = [...town.houses, ...outside];
    const open = houses.filter(({ ring }) => {
      const middle = centreOf(ring);
      return inside(middle, ring) && paths.isFree(middle);
    });
    expect(open.map(({ ring }) => ring[0])).toEqual([]);
  });

  it("walks from the souk to the Barbora mosque, the old El Feth school and the old cemetery", () => {
    // From point to point along the middle of the streets, and from one street to the next where they meet.
    const network = new Map<string, Point[]>();
    const key = (p: Point) => p.map((v) => v.toFixed(1)).join();
    const link = (a: Point, b: Point) => {
      network.set(key(a), [...(network.get(key(a)) ?? []), b]);
      network.set(key(b), [...(network.get(key(b)) ?? []), a]);
    };
    const parts = new Map(
      streets
        .filter(({ line }) => line.some((p) => inside(p, ksar)))
        .map((street) => [street.id, pointsOn(street.line, 1.5)]),
    );
    for (const points of parts.values()) {
      points.forEach((p, i) => i && link(points[i - 1]!, p));
      for (const end of [points[0]!, points.at(-1)!])
        for (const { street } of streetMap.near(end, 2.5))
          for (const p of parts.get(street.id) ?? [])
            if (distance(p, end) < 2.5 && key(p) !== key(end)) link(p, end);
    }
    const all = [...parts.values()].flat();
    const nearest = (to: Point) =>
      all.reduce((best, p) => (distance(p, to) < distance(best, to) ? p : best));
    const route = (from: Point, to: Point) => {
      const [a, b] = [nearest(from), nearest(to)];
      const back = new Map<string, Point | undefined>([[key(a), undefined]]);
      const queue = [a];
      for (const p of queue) {
        if (key(p) === key(b)) break;
        for (const next of network.get(key(p)) ?? [])
          if (!back.has(key(next))) {
            back.set(key(next), p);
            queue.push(next);
          }
      }
      const way: Point[] = [];
      for (let p: Point | undefined = b; p; p = back.get(key(p))) way.push(p);
      return way.reverse();
    };
    const stops: Point[] = [
      [-60, -75],
      [24, -140],
      [103, -215],
      [-60, -300],
    ];
    let walker = paths.stand([-60, -75]);
    for (let i = 1; i < stops.length; i++) {
      const way = route(stops[i - 1]!, stops[i]!);
      expect(way.length, `no way to ${stops[i]!.join()}`).toBeGreaterThan(20);
      for (const p of way) {
        const step = goTo(walker, p, 0.9);
        expect(step.far, `on the way to ${stops[i]!.join()}, at ${p.join()}`).toBeLessThan(1);
        walker = step.walker;
      }
      expect(distance([walker.x, walker.z], stops[i]!)).toBeLessThan(25);
    }
  });

  it("passes no wall, however fast", () => {
    // Runs against walls from many streets in all directions, at 40 metres a second and 15 pictures a second.
    let hits = 0;
    let inWalls = 0;
    for (const { line } of inKsar.slice(0, 160)) {
      const start = freeNear(line[Math.floor(line.length / 2)]!);
      for (let turn = 0; turn < 6.28; turn += 0.7) {
        let walker = paths.stand(start);
        for (let i = 0; i < 6; i++) {
          const next = paths.walk(walker, Math.cos(turn) * 2.7, Math.sin(turn) * 2.7);
          if (distance([walker.x, walker.z], [next.x, next.z]) < 2.6) hits++;
          walker = next;
          // Not nearer to a wall than somebody is wide, and never behind it.
          if (!walls.isFree([walker.x, walker.z], { ...body(walker.foot), radius: RADIUS - 0.03 }))
            inWalls++;
        }
      }
    }
    expect(inWalls).toBe(0);
    expect(hits).toBeGreaterThan(500);
  });

  it("does not walk over the graves", () => {
    const graves = open.filter(({ kind }) => kind === "cemetery").flatMap(({ shapes }) => shapes);
    expect(graves.length).toBeGreaterThan(0);
    for (const [outer] of graves) {
      const middle = outer!.reduce(([x, z], p) => [x + p[0], z + p[1]] as Point, [0, 0]);
      const to: Point = [middle[0] / outer!.length, middle[1] / outer!.length];
      for (const p of pointsOn([...outer!, outer![0]!], 4)) {
        // From a few metres outside straight to the middle.
        const far = distance(p, to);
        const from: Point = [
          to[0] + ((p[0] - to[0]) * (far + 5)) / far,
          to[1] + ((p[1] - to[1]) * (far + 5)) / far,
        ];
        if (!paths.isFree(from) || inside(from, outer!)) continue;
        const { walker } = goTo(paths.stand(from), to, 1);
        const deep = inside([walker.x, walker.z], outer!)
          ? Math.min(
              ...pointsOn([...outer!, outer![0]!], 0.5).map((q) =>
                distance(q, [walker.x, walker.z]),
              ),
            )
          : 0;
        expect(deep, `over the wall from ${from.map(Math.round).join()}`).toBeLessThan(3);
      }
    }
  });
});

describe("the streets", () => {
  it("are free over most of their width", () => {
    for (const { id, line, width, source } of inKsar) {
      if (source === "rule") continue;
      const points = pointsOn(line, 2);
      const free = points.map((p) => walls.clear(p, body(paths.heightAt(p)), width));
      // Only a gate, an arch or the pillars of a landmark make one narrower.
      const narrow = free.filter((clear) => clear < width / 2 - 0.45).length;
      expect(narrow / points.length, `${id} is ${width} m wide`).toBeLessThan(0.34);
      expect(Math.min(...free), id).toBeGreaterThan(0.55);
    }
  });

  it("have even steps where they are steep, and nowhere else", () => {
    const flights = flightsOf(streets, ground, ksar);
    expect(flights.length).toBeGreaterThan(3);
    for (const { heights, foot, street } of flights) {
      const middle = heights.map(([left, right]) => (left + right) / 2);
      middle.forEach((height, i) => {
        const rise = height - (middle[i - 1] ?? foot);
        expect(rise, `step ${i} of ${street}`).toBeGreaterThan(0.05);
        expect(rise, `step ${i} of ${street}`).toBeLessThan(0.3);
      });
      expect((middle.at(-1)! - foot) / middle.length).toBeCloseTo(0.16, 1);
    }
  });
});
