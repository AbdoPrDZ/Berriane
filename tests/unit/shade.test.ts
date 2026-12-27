import { beforeAll, describe, expect, it } from "vitest";
import { chanceOf } from "../../ui/src/core/chance.ts";
import type { Frame } from "../../ui/src/core/cover.ts";
import { build, groundHeights, shadeOf, skyAround, softened } from "../../ui/src/core/shade.ts";
import { boxOf, centreOf, distance, inside, meets, type Point } from "../../ui/src/core/shapes.ts";
import { sunOf, towards } from "../../ui/src/core/sun.ts";
import { ZONES } from "../../ui/src/lighting/frames.ts";
import { prepare, light, type Prepared } from "../../ui/src/lighting/zones.ts";
import { grove, ground, houses as inKsar, outside, sites, town } from "../support/town.ts";

const houses = [...inKsar, ...outside];
const frame: Frame = { x0: 0, z0: 0, step: 0.5, nx: 200, nz: 200 };
/** A tower of 4 by 4 m, 10 m high, in the middle of a plain. */
const tower = () => {
  const plain = groundHeights(frame, () => 0);
  const [a, b] = [48, 52];
  build(plain, [a, 10, a, b, 10, a, b, 10, b, a, 10, b], [0, 1, 2, 0, 2, 3]);
  return plain;
};
const at = (x: number, z: number) => Math.floor(z / 0.5) * frame.nx + Math.floor(x / 0.5);

describe("shade", () => {
  it("falls away from the sun, as long as the height says", () => {
    // The sun stands in the east, half way up.
    const limit = shadeOf(tower(), [Math.SQRT1_2, Math.SQRT1_2, 0]);
    expect(limit[at(47, 50)]).toBeCloseTo(9, 0);
    expect(limit[at(43, 50)]).toBeCloseTo(5, 0);
    expect(limit[at(39, 50)]).toBeCloseTo(1, 0);
    expect(limit[at(36, 50)]).toBeLessThan(0);
    expect(limit[at(55, 50)]).toBeLessThan(0);
    expect(limit[at(43, 55)]).toBeLessThan(0);
  });

  it("is not mixed across a wall when its edge is made softer", () => {
    const heights = tower();
    // The roof lies in the sun, the ground beside it in the shade up to 9 m.
    const limit = shadeOf(heights, [Math.SQRT1_2, Math.SQRT1_2, 0]);
    const soft = softened(heights, limit);
    expect(soft[at(47.8, 50)]! - limit[at(47.8, 50)]!).toBeCloseTo(0, 0);
    // On the plain, where nothing stands, it is.
    const edge = at(38.2, 50);
    const step = [...Array(8).keys()].map((i) => soft[edge - i]! - soft[edge - i - 1]!);
    expect(Math.max(...step.map(Math.abs))).toBeLessThan(1);
  });

  it("is less sky the nearer a wall is", () => {
    const { sky, rise } = skyAround(tower(), 16);
    expect(sky[at(5, 5)]).toBeGreaterThan(0.98);
    // Worked out by hand: a wall 4 m wide and 10 m high at 1.75 m takes away 23 % of the sky.
    expect(Math.abs(sky[at(46, 50)]! - 0.77)).toBeLessThan(0.03);
    expect(sky[at(46, 50)]!).toBeLessThan(sky[at(40, 50)]!);
    expect(sky[at(50, 50)]).toBeCloseTo(1, 1);
    expect(rise[at(46, 50)]).toBeGreaterThan(2);
  });
});

describe("the light of the ksar", () => {
  let ready: Prepared;
  beforeAll(() => {
    ready = prepare("ksar", town, outside);
  });

  it.each(["golden", "midday"] as const)("agrees with exact rays in %s light", (preset) => {
    const way = towards(sunOf(preset));
    const limit = shadeOf(ready.heights, way);
    const { x0, z0, step, nx } = ZONES.ksar;
    const boxes = houses.map(({ ring }) => boxOf(ring));
    const flat = Math.hypot(way[0], way[2]);
    const towardsSun: Point = [way[0] / flat, way[2] / flat];
    /** Whether the outer walls of a house stand between a place and the sun. */
    const isShaded = (p: Point, y: number) =>
      houses.some((house, i) => {
        const box = boxes[i]!;
        const near = Math.hypot((box.x0 + box.x1) / 2 - p[0], (box.z0 + box.z1) / 2 - p[1]);
        if (near > 140) return false;
        return house.ring.some((a, k) => {
          const t = meets(p, towardsSun, a, house.ring[(k + 1) % house.ring.length]!);
          return t !== undefined && y + (t * way[1]) / flat < house.top;
        });
      });
    const marked = Object.values(sites).flatMap((parts) =>
      parts.slice(0, 1).map(({ shape }) => centreOf(shape[0]!)),
    );
    const chance = chanceOf(11);
    let [right, all] = [0, 0];
    while (all < 200) {
      const p: Point = [-150 + chance() * 380, -180 + chance() * 420];
      // Streets and squares, away from the landmarks and the trees, which this simple test does not know.
      if (Math.hypot(p[0] - 78, p[1] + 143) < 90) continue;
      if (marked.some((middle) => distance(middle, p) < 65)) continue;
      if (grove.plants.some(({ at }) => distance(at, p) < 25)) continue;
      if (
        houses.some(({ ring }, i) => p[0] > boxes[i]!.x0 && p[0] < boxes[i]!.x1 && inside(p, ring))
      )
        continue;
      const y = ground.at(...p) + 0.3 + chance() * 3;
      const cell = Math.floor((p[1] - z0) / step) * nx + Math.floor((p[0] - x0) / step);
      if (limit[cell]! > y === isShaded(p, y)) right++;
      all++;
    }
    expect(right / all).toBeGreaterThan(0.95);
  });

  it("leaves the night without a shade", () => {
    const { shade, around } = light(ready, [0.9, -0.1, 0]);
    expect(new Set(shade.filter((_, i) => i % 2 === 0)).size).toBe(1);
    expect(around.some((value) => value > 100)).toBe(true);
  });
});
