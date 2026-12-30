import { describe, expect, test } from "vitest";
import { distance, type Point } from "../../ui/src/core/shapes.ts";
import { requestFor, sidesOf, windOf } from "../../ui/src/data/request.ts";
import { landmarkFile } from "../../ui/src/data/schemas.ts";
import { MODEL_LIMITS, SURFACES } from "../../ui/src/data/glb.ts";
import {
  joined,
  joining,
  refusalOf,
  shareWall,
  spotAgain,
  spotAt,
  spotOfHouse,
  spotOfLandmark,
  without,
  type Spot,
} from "../../ui/src/data/spot.ts";
import { BUILDINGS_LIMITS, sendContribution } from "../../ui/src/data/contribution.ts";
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
      const text = requestFor({
        buildings: [{ names: [] }],
        spot,
        land,
        file: "house",
        language: "French",
      });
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
      const text = requestFor({
        buildings: [{ names }],
        spot,
        land,
        file: one.id,
        language: "Arabic",
      });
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

describe("several buildings together", () => {
  const block = (x: number, z: number, wide = 10, deep = 10): Point[] => [
    [x, z],
    [x + wide, z],
    [x + wide, z + deep],
    [x, z + deep],
  ];
  /** Three houses in a row: each shares a wall with the next one. */
  const row = () => {
    for (const house of town.houses) {
      const first = spotOfHouse(house, town.ground);
      const second = joining([first], known).find(({ landmark }) => !landmark);
      const third =
        second &&
        joining([first, second], known).find(
          (one) => !one.landmark && refusalOf([first], one) === "apart",
        );
      if (third) return [first, second, third] as [Spot, Spot, Spot];
    }
    throw new Error("There is no row of three houses");
  };

  test("a shared wall is more than a corner, and no street lies between", () => {
    const one = block(0, 0);
    expect(shareWall(one, block(10, 0))).toBe(true);
    expect(shareWall(one, block(10.4, 3, 5, 5))).toBe(true);
    expect(shareWall(one, block(12, 0))).toBe(false);
    expect(shareWall(one, block(10, 10))).toBe(false);
    expect(shareWall(one, block(10, 9.8))).toBe(false);
    expect(shareWall(one, block(4, 4, 2, 2))).toBe(true);
  });

  test("it finds the neighbours that the town knows", () => {
    for (const { ring, beside } of town.houses.slice(0, 400))
      beside.forEach((other, i) => {
        // Two hundredths less than half a metre may be lost by rounding.
        if (other >= 0 && distance(ring[i]!, ring[(i + 1) % ring.length]!) > 0.6)
          expect(shareWall(ring, town.houses[other]!.ring)).toBe(true);
      });
  });

  test("only what touches can join, and what loses its hold goes, too", () => {
    const [first, second, third] = row();
    expect(refusalOf([first], second)).toBeUndefined();
    expect(refusalOf([first], third)).toBe("apart");
    expect(refusalOf([first, second], third)).toBeUndefined();
    expect(refusalOf([first], spotAt([3000, 1500], known, 10))).toBe("apart");
    const many = Array.from({ length: BUILDINGS_LIMITS.count }, () => first);
    expect(refusalOf(many, second)).toBe("many");
    expect(without([first, second, third], second)).toEqual([first]);
    expect(without([first, second, third], third)).toEqual([first, second]);
    expect(without([first], first)).toEqual([]);
  });

  test("they get one request, and the server takes them", () => {
    const spots = row();
    const spot = joined(spots, town.ground)!;
    const text = requestFor({
      buildings: [{ names: ["Shop"] }, { names: [] }, { names: [] }],
      spot,
      land,
      file: "houses",
      language: "English",
    });
    expect(text).toContain("These are 3 buildings that share walls");
    for (const i of [1, 2, 3]) {
      expect(text).toContain(`Part ${i} (building ${i})`);
      expect(text).toMatch(new RegExp(`- Building ${i}: [\\d.]+ m high today`));
    }
    expect(text).not.toMatch(/NaN|undefined|Infinity|\[object/);
    const buildings = spots.map(({ at }) => ({ landmark: null, at }));
    const rest = { words: "", taken: "", credit: "", agreed: true, website: "" };
    const sent = { kind: "model", landmark: null, at: spot.at, files: ["a".repeat(43)], ...rest };
    expect(sendContribution.safeParse({ ...sent, buildings }).error).toBeUndefined();
    for (const one of spots)
      expect(spotAgain({ landmark: null, at: one.at }, known)?.parts).toEqual(one.parts);
  });
});
