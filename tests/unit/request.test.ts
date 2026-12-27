import { describe, expect, test } from "vitest";
import type { Point } from "../../ui/src/core/shapes.ts";
import { requestFor, sidesOf, windOf } from "../../ui/src/data/request.ts";
import { landmarkFile } from "../../ui/src/data/schemas.ts";
import { MODEL_LIMITS, SURFACES } from "../../ui/src/data/glb.ts";
import { spotAt, spotOfLandmark } from "../../ui/src/data/spot.ts";
import { readJson } from "../../scripts/lib/files.ts";
import { town } from "../support/town.ts";

const { landmarks } = landmarkFile.parse(readJson("ui/public/assets/landmarks.json"));
const known = { landmarks, sites: town.sites, houses: town.houses, ground: town.ground };
const land = (x: number, z: number) => town.ground.at(x, z);

describe("the request for the AI", () => {
  test("directions are those of the compass", () => {
    const winds: [Point, string][] = [
      [[0, -1], "north"],
      [[1, 0], "east"],
      [[0, 1], "south"],
      [[-1, 0], "west"],
      [[1, -1], "north-east"],
      [[-1, 0.9], "south-west"],
    ];
    for (const [way, wind] of winds) expect(windOf(way)).toBe(wind);
  });

  test("the sides look outwards, whichever way the outline runs", () => {
    const ring: Point[] = [
      [100, 200],
      [110, 200],
      [110, 206],
      [100, 206],
    ];
    const sides = sidesOf({ ring }, [105, 203]);
    expect(sides.map(({ looks }) => looks)).toEqual(["north", "east", "south", "west"]);
    expect(sides[0]).toMatchObject({ from: [-5, -3], to: [5, -3], long: 10 });
    const other = sidesOf({ ring: ring.toReversed() }, [105, 203]);
    expect(other.map(({ looks }) => looks)).toEqual(["south", "east", "north", "west"]);
  });

  test("somebody who points at a building gets that building", () => {
    const minaret = landmarks.find(({ id }) => id === "old-minaret")!;
    const middle: Point = [minaret.at![0], minaret.at![2]];
    expect(spotAt(middle, known, 0).landmark).toBe("old-minaret");
    const hall = spotAt([-105, 326], known, 0);
    expect(hall.landmark).toBe("town-hall");
    expect(hall.high).toBeGreaterThan(5);
    const house = town.houses.find(({ sure, levels }) => sure && levels === 2)!;
    const [x, z] = spotAt(house.ring[0]!, known, 0).at;
    expect([x, z].every(Number.isFinite)).toBe(true);
    const inTheDesert = spotAt([3000, 1500], known, 10);
    expect(inTheDesert).toEqual({ at: [3000, 1500], parts: [] });
  });

  test("the origin of a house lies in its middle, and every house gets a request", () => {
    for (const { ring } of town.houses.slice(0, 200)) {
      const x = ring.reduce((sum, p) => sum + p[0], 0) / ring.length;
      const z = ring.reduce((sum, p) => sum + p[1], 0) / ring.length;
      const spot = spotAt([x, z], known, 0);
      const text = requestFor({ names: [], spot, land, file: "house", language: "French" });
      expect(text).not.toMatch(/NaN|undefined|Infinity/);
      for (const part of spot.parts)
        for (const { long } of sidesOf(part, spot.at)) expect(long).toBeGreaterThan(0);
    }
  });

  test("it says everything that the check asks for, for every landmark", () => {
    for (const one of landmarks) {
      const spot = spotOfLandmark(one, town.sites, town.ground);
      if (!spot) continue;
      const names = [one.name.en, one.name.ar];
      const text = requestFor({ names, spot, land, file: one.id, language: "Arabic" });
      expect(text).toContain(one.name.ar);
      expect(text).toContain(`${one.id}.glb`);
      expect(text).toContain("Talk to me in Arabic");
      expect(text).toContain(String(MODEL_LIMITS.usual));
      for (const surface of SURFACES) expect(text).toContain(`\n  - ${surface}: `);
      expect(text).not.toMatch(/NaN|undefined|Infinity|\[object/);
      // An AI on a free plan has to take it together with photographs.
      expect(text.length).toBeLessThan(16_000);
    }
  });
});
