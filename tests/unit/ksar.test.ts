import { describe, expect, it } from "vitest";
import { STREET } from "../../ui/src/core/houses.ts";
import { distance, inside, nearestOn, type Point } from "../../ui/src/core/shapes.ts";
import { drawHouses, tilesOf } from "../../ui/src/world/architecture/ksar/draw.ts";
import { designsOf, type Front, type Hole } from "../../ui/src/world/architecture/ksar/rules.ts";
import { drawKsar, drawTile, FAR, GONE } from "../../ui/src/world/architecture/ksar/tiles.ts";
import { shopsBeside } from "../../ui/src/world/landmarks/market-street.ts";
import type { Solid } from "../../ui/src/world/shapes/builder.ts";
import { ground, houses, sites, town } from "../support/town.ts";

const { designs, walls } = town;
const land = (x: number, z: number) => ground.at(x, z);
/** A place `out` metres before a wall. */
const before = ({ a, b }: Front, s: number, out: number): Point => {
  const long = distance(a, b);
  const [ux, uz] = [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
  return [a[0] + ux * s + uz * out, a[1] + uz * s - ux * out];
};
const holes = designs.flatMap(({ fronts }, i) =>
  fronts.flatMap((front) => front.holes.map((hole) => ({ house: houses[i]!, front, hole }))),
);
const isDoor = ({ kind }: Hole) => kind === "door" || kind === "gate";

describe("the rules of the houses", () => {
  it("give no two neighbours the same look", () => {
    houses.forEach(({ beside }, i) => {
      for (const k of beside) {
        if (k < 0) continue;
        expect(designs[k]!.wall, `houses ${i} and ${k}`).not.toEqual(designs[i]!.wall);
      }
    });
  });

  it("give every house with room at a street one door", () => {
    const without: number[] = [];
    designs.forEach(({ fronts }, i) => {
      const doors = fronts.flatMap((front) => front.holes.filter(isDoor));
      expect(doors.length).toBeLessThanOrEqual(1);
      const room = fronts.some(({ a, b, street }) => street && distance(a, b) > 1.5);
      if (room && !doors.length) without.push(i);
    });
    // Some houses have only the walls of the shops at the street.
    expect(without.length).toBeLessThan(houses.length * 0.03);
  });

  it("open doors to a street, never into a wall", () => {
    const wrong = holes.filter(({ front, hole }) => {
      if (!isDoor(hole)) return false;
      const at = before(front, hole.at, 0.6);
      return (
        !front.street || !walls.isFree(at, { low: hole.low + 0.3, high: hole.high, radius: 0.3 })
      );
    });
    expect(wrong.map(({ front, hole }) => before(front, hole.at, 0))).toEqual([]);
  });

  it("cut no opening by a neighbour, by the ground or by another opening", () => {
    for (const { house, front, hole } of holes) {
      const long = distance(front.a, front.b);
      expect(hole.at - hole.wide / 2).toBeGreaterThan(0.2);
      expect(hole.at + hole.wide / 2).toBeLessThan(long - 0.2);
      expect(hole.high).toBeLessThan(house.roof);
      const s = hole.at / long;
      expect(hole.low).toBeGreaterThan(land(...front.a) * (1 - s) + land(...front.b) * s);
      for (const other of front.holes)
        if (other !== hole)
          expect(
            Math.abs(other.at - hole.at) > (other.wide + hole.wide) / 2 ||
              other.low > hole.high ||
              other.high < hole.low,
          ).toBe(true);
      if (!isDoor(hole))
        expect(
          walls.isFree(before(front, hole.at, 0.6), {
            low: hole.low,
            high: hole.high,
            radius: 0.1,
          }),
        ).toBe(true);
    }
  });

  it("keep the stair and the well on the terrace", () => {
    designs.forEach(({ stair, well }, i) => {
      const { ring } = houses[i]!;
      const isOn = (p: Point) =>
        inside(p, ring) ||
        ring.some((a, k) => nearestOn(p, a, ring[(k + 1) % ring.length]!).far < 0.05);
      for (const p of [...(stair?.ring ?? []), ...(well ?? [])]) expect(isOn(p)).toBe(true);
      if (stair && well) for (const p of well) expect(inside(p, stair.ring)).toBe(false);
    });
  });

  it("give the same houses every time", () => {
    expect(designsOf(houses, { land, walls, taken: shopsBeside(sites) })).toEqual(designs);
  });

  it("stay calm: few openings, and closed ground floors", () => {
    const windows = holes.filter(({ hole }) => hole.kind === "window").length;
    expect(windows / houses.length).toBeLessThan(3);
    const streets = houses.filter(({ beside }) => beside.includes(STREET)).length;
    expect(streets).toBeGreaterThan(houses.length * 0.7);
  });
});

describe("the drawn houses", () => {
  const tiles = drawKsar(town);
  const triangles = ({ index }: Solid) => index.length / 3;
  const fine = new Map(tiles.map(({ key }) => [key, triangles(drawTile(town, key, 0))]));

  it("keep their share of the budget at the busiest place", () => {
    expect(tiles.length).toBeLessThanOrEqual(30);
    let [most, where] = [0, ""];
    for (const { ring } of houses) {
      const p = ring[0]!;
      const near = tiles.map(({ key, middle, far, at, reach }) => {
        const [x, z] = [at[0] - p[0], at[2] - p[1]];
        const long = Math.hypot(x, z);
        const shape = long - reach < GONE ? fine.get(key)! : triangles(long < FAR ? middle : far);
        // Half of the angle under which the tile is seen.
        const half = long > reach ? Math.asin(reach / long) : Math.PI;
        return { turn: Math.atan2(x, z), half, shape };
      });
      // What a picture 100 degrees wide holds, whichever way it looks.
      for (let turn = 0; turn < Math.PI * 2; turn += Math.PI / 6) {
        const sum = near.reduce((all, tile) => {
          const off = Math.abs(Math.atan2(Math.sin(tile.turn - turn), Math.cos(tile.turn - turn)));
          return off - tile.half < Math.PI / 3.6 ? all + tile.shape : all;
        }, 0);
        if (sum > most) [most, where] = [sum, p.join(", ")];
      }
    }
    expect(most, `at ${where}`).toBeLessThan(250_000);
  });

  it("draw every house once", () => {
    expect([...tilesOf(houses).values()].flat().sort((a, b) => a - b)).toEqual(
      houses.map((_, i) => i),
    );
  });

  it.each([0, 1, 2] as const)("show their outer sides in level %i", (detail) => {
    const { position, normal, index } = drawHouses(
      houses.map((_, i) => i).filter((i) => i % 5 === 0),
      houses,
      designs,
      land,
      detail,
    );
    const at = (i: number) => [0, 1, 2].map((k) => position[i * 3 + k]!);
    for (let i = 0; i < index.length; i += 3) {
      const [a, b, c] = [at(index[i]!), at(index[i + 1]!), at(index[i + 2]!)];
      const [u, v] = [b.map((n, k) => n - a[k]!), c.map((n, k) => n - a[k]!)];
      const cross = [
        u[1]! * v[2]! - u[2]! * v[1]!,
        u[2]! * v[0]! - u[0]! * v[2]!,
        u[0]! * v[1]! - u[1]! * v[0]!,
      ];
      const size = Math.hypot(...cross);
      if (size < 0.03) continue;
      const n = [0, 1, 2].map((k) => normal[index[i]! * 4 + k]! / 127);
      const same = cross.reduce((sum, one, k) => sum + one * n[k]!, 0) / size;
      if (same < 0.9) throw new Error(`A triangle at ${a.join(", ")} is seen from the wrong side`);
    }
  });
});
