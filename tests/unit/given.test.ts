import { describe, expect, it } from "vitest";
import { packGiven, readGiven } from "../../ui/src/core/given.ts";
import { proofNumber } from "../../ui/src/core/proof.ts";
import { nearestOn, inside, type Point } from "../../ui/src/core/shapes.ts";
import { givenModels } from "../../ui/src/data/schemas.ts";
import { LAYER } from "../../ui/src/world/materials/layers.ts";
import { drawHouses } from "../../ui/src/world/architecture/ksar/draw.ts";
import type { Detail } from "../../ui/src/world/shapes/masonry.ts";
import list from "../../data/given.json" with { type: "json" };
import { ground, houses, readPacked, town } from "../support/town.ts";

const { designs, given } = town;
const land = (x: number, z: number) => ground.at(x, z);
const draw = (which: number[], detail: Detail) =>
  drawHouses(which, houses, designs, land, detail, given);
const farOutside = (at: Point, ring: Point[]) =>
  inside(at, ring)
    ? 0
    : Math.min(...ring.map((a, i) => nearestOn(at, a, ring[(i + 1) % ring.length]!).far));

describe("the shapes that somebody gave", () => {
  it("are all in the town", () => {
    const { models } = givenModels.parse(list);
    expect([...given.values()].map(({ id }) => id)).toEqual(models.map(({ id }) => id));
  });

  it("come out of their file as they went in", () => {
    const file = readPacked("given.bin");
    expect(Buffer.from(packGiven(readGiven(file))).equals(file)).toBe(true);
  });

  it("have only surfaces of the town", () => {
    for (const { surfaces } of given.values())
      for (const { layer } of surfaces) expect(LAYER).toHaveProperty(layer);
  });

  it("stand on the place of their house, as high as it, and look given", () => {
    for (const i of given.keys()) {
      const { ring, top, foot } = houses[i]!;
      const { position, look } = draw([i], 0);
      let [low, high, beside] = [Infinity, -Infinity, 0];
      for (let k = 0; k < position.length; k += 3) {
        low = Math.min(low, position[k + 1]!);
        high = Math.max(high, position[k + 1]!);
        beside = Math.max(beside, farOutside([position[k]!, position[k + 2]!], ring));
      }
      expect(Math.abs(high - top)).toBeLessThan(0.02);
      // No gap below its walls.
      expect(low).toBeLessThan(foot + 0.5);
      // Pots, sills and steps reach a little over the street.
      expect(beside).toBeLessThan(0.7);
      for (let k = 3; k < look.length; k += 4)
        expect(Math.floor(look[k]! / 16)).toBe(proofNumber("given"));
    }
  });

  it("are lighter from far away", () => {
    for (const i of given.keys())
      expect(draw([i], 1).index.length).toBeLessThan(draw([i], 0).index.length);
  });

  it("leave no hole beside a part that is lower than their top", () => {
    for (const i of given.keys())
      for (const k of new Set(houses[i]!.beside.filter((one) => one >= 0))) {
        const { ring, beside, foot } = houses[k]!;
        const { position } = draw([k], 2);
        const side = beside.indexOf(i);
        const [a, b] = [ring[side]!, ring[(side + 1) % ring.length]!];
        // The wall towards the given shape goes down to the ground.
        const lows = [a, b].map((corner) => {
          let low = Infinity;
          for (let n = 0; n < position.length; n += 3)
            if (Math.hypot(position[n]! - corner[0], position[n + 2]! - corner[1]) < 0.01)
              low = Math.min(low, position[n + 1]!);
          return low;
        });
        for (const low of lows) expect(low).toBeCloseTo(foot, 1);
      }
  });
});
