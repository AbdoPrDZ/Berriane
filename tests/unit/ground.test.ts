import { describe, expect, it } from "vitest";
import { areaOfShapes, cut, streetGround } from "../../scripts/geo/blocks.ts";
import { terraceAt } from "../../scripts/geo/terrain.ts";
import { toPlace } from "../../ui/src/core/place.ts";
import { areaOf, boxOf, centreOf, distance, inside, pointsOn } from "../../ui/src/core/shapes.ts";
import { ground, ksar, open, streets } from "../support/town.ts";

const at = (lat: number, lon: number) => {
  const { x, z } = toPlace(lat, lon);
  return ground.at(x, z);
};

describe("the ground", () => {
  it("has the hill of the ksar: crest, Barbora, Sidi-Smahi, grove", () => {
    const box = boxOf(ksar);
    let crest = 0;
    for (let x = box.x0; x < box.x1; x += 5)
      for (let z = box.z0; z < box.z1; z += 5)
        if (inside([x, z], ksar)) crest = Math.max(crest, ground.at(x, z));
    const barbora = at(32.83128, 3.76582);
    const sidiSmahi = at(32.83199, 3.76479);
    const grove = ground.at(330, -100);
    expect(crest).toBeGreaterThan(barbora + 2);
    expect(barbora).toBeGreaterThan(sidiSmahi + 5);
    expect(sidiSmahi).toBeGreaterThan(grove + 3);
  });

  it("has no jump along a street", () => {
    let steepest = 0;
    for (const { line } of streets) {
      const all = pointsOn(line, 1);
      for (let i = 1; i < all.length; i++) {
        const [a, b] = [all[i - 1]!, all[i]!];
        const long = distance(a, b);
        if (long < 0.3) continue;
        steepest = Math.max(steepest, Math.abs(ground.at(...a) - ground.at(...b)) / long);
      }
    }
    // An alley may be a stair, but nowhere a wall.
    expect(steepest).toBeLessThan(0.75);
  });

  it("is level where a photograph shows a terrace", () => {
    // The yard of the new El Feth school, held by its supporting wall.
    for (const [x, z] of [
      [238, 120],
      [234, 145],
      [236, 170],
    ] as const)
      expect(Math.abs(ground.at(x, z) - 543)).toBeLessThan(0.15);
    expect(ground.at(256, 160)).toBeLessThan(537.5);
  });

  it("eases from a terrace back to the slope", () => {
    const edge = [
      [0, 0, 5, 4],
      [10, 0, 5, 4],
      [10, 10, 5, 4],
      [0, 10, 5, 4],
    ] as [number, number, number, number][];
    expect(terraceAt([5, 5], edge, 1)).toBeCloseTo(5, 6);
    expect(terraceAt([12, 5], edge, 1)).toBeCloseTo(3, 6);
    expect(terraceAt([14.5, 5], edge, 1)).toBe(1);
  });

  it("goes on without a gap where a finer grid ends", () => {
    for (const grid of ground.grids.slice(0, -1)) {
      const edge = grid.x0 + (grid.nx - 1) * grid.step;
      for (let z = grid.z0; z < grid.z0 + (grid.nz - 1) * grid.step; z += 37)
        expect(Math.abs(ground.at(edge - 0.01, z) - ground.at(edge + 0.01, z))).toBeLessThan(0.1);
    }
  });
});

describe("the streets", () => {
  it("enclose the ksar as large as the official guide says, nearly 27 hectares", () => {
    expect(areaOf(ksar) / 10_000).toBeGreaterThan(25.5);
    expect(areaOf(ksar) / 10_000).toBeLessThan(27.5);
  });

  it("have a sensible width", () => {
    for (const { id, width } of streets) {
      expect(width).toBeGreaterThanOrEqual(1.4);
      // The asphalt of a junction and of a square was measured as wide bands.
      expect(width, id).toBeLessThanOrEqual(id.startsWith("added/") ? 15 : 10);
    }
  });
});

it("has no block of houses larger than 7,000 m², apart from open land", () => {
  const blocks = cut(
    cut([[ksar]], streetGround(streets)),
    open.flatMap(({ shapes }) => shapes),
  );
  expect(blocks.length).toBeGreaterThan(70);
  const large = blocks.filter((block) => areaOfShapes([block]) > 7000);
  expect(large.map(([outer]) => centreOf(outer!))).toEqual([]);
});
