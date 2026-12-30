import { BufferAttribute } from "three";
import { describe, expect, it } from "vitest";
import { heightOf, type Given } from "../../ui/src/core/given.ts";
import { areaOf, centreOf } from "../../ui/src/core/shapes.ts";
import { MOST_TRIANGLES, type Model } from "../../ui/src/data/published.ts";
import type { LandmarkFile } from "../../ui/src/data/schemas.ts";
import { readShape } from "../../ui/src/data/shape.ts";
import { simpler } from "../../ui/src/data/simpler.ts";
import { spotOfHouse, spotOfLandmark } from "../../ui/src/data/spot.ts";
import { drawHouses } from "../../ui/src/world/architecture/ksar/draw.ts";
import { choose, MOST } from "../../ui/src/world/given/choose.ts";
import { drawModel, placesOf } from "../../ui/src/world/given/places.ts";
import { cut, Fences, replace } from "../../ui/src/world/given/replaced.ts";
import { obstaclesOf } from "../../ui/src/world/obstacles.ts";
import facts from "../../ui/public/assets/landmarks.json" with { type: "json" };
import { block, roughWall } from "../support/glb.ts";
import { ground, houses, islands, ksar, outside, sites, streets, town } from "../support/town.ts";

const { landmarks } = facts as unknown as LandmarkFile;
const land = (x: number, z: number) => ground.at(x, z);
const modelAt = (id: string, buildings: [number, number][], at = buildings[0]!): Model => ({
  id,
  at,
  buildings,
  credit: "",
  triangles: { fine: 12, middle: 12, far: 12 },
  high: 6,
  from: "",
});
const placeOf = (i: number) => spotOfHouse(houses[i]!, ground).at;
/** A house of the ksar without a given shape, with a neighbour of the same kind. */
const first = houses.findIndex(
  ({ beside }, i) =>
    !town.given.has(i) &&
    beside.some((one) => one >= 0) &&
    beside.every((one) => !town.given.has(one)),
);
const neighbour = houses[first]!.beside.find((one) => one >= 0)!;

describe("the shape of a sent model", () => {
  it("is what was sent, with its size in metres", () => {
    const shape = readShape(block([10, 6, 8]));
    expect(shape.index.length).toBe(36);
    expect(heightOf(shape)).toBeCloseTo(6, 2);
    expect(shape.surfaces.map(({ layer }) => layer)).toEqual(["render"]);
  });

  it("looks outwards, also when its maker mirrored it", () => {
    const outwards = (shape: ReturnType<typeof readShape>) => {
      let volume = 0;
      for (let i = 0; i < shape.index.length; i += 3) {
        const [a, b, c] = [0, 1, 2].map((k) => {
          const at = shape.index[i + k]! * 3;
          return [0, 1, 2].map((n) => shape.places[at + n]! * shape.step);
        }) as [number[], number[], number[]];
        volume +=
          (a[0]! * (b[1]! * c[2]! - b[2]! * c[1]!) +
            a[1]! * (b[2]! * c[0]! - b[0]! * c[2]!) +
            a[2]! * (b[0]! * c[1]! - b[1]! * c[0]!)) /
          6;
      }
      return volume;
    };
    const plain = outwards(readShape(block([10, 6, 8])));
    const mirrored = readShape(
      block([10, 6, 8], (gltf) => Object.assign(gltf, { nodes: [{ mesh: 0, scale: [-1, 1, 1] }] })),
    );
    expect(Math.abs(plain)).toBeCloseTo(480, 0);
    expect(outwards(mirrored)).toBeCloseTo(plain, 0);
  });

  it("gets simpler for the distance, and keeps its size", () => {
    const whole = readShape(roughWall(60));
    expect(whole.index.length / 3).toBe(7200);
    for (const most of [MOST_TRIANGLES.middle, MOST_TRIANGLES.far]) {
      const made = simpler(whole, most);
      expect(made.index.length / 3).toBeLessThanOrEqual(most);
      expect(made.index.length).toBeGreaterThan(0);
      expect(heightOf(made)).toBeGreaterThan(5);
    }
    expect(simpler(whole, 7200)).toBe(whole);
  });
});

describe("the place of a published model", () => {
  const places = (...models: Model[]) => placesOf(models, town, outside, landmarks);

  it("is the house that was chosen, in the ksar and outside", () => {
    const far = spotOfHouse(outside[7]!, ground).at;
    const { placed, left } = places(modelAt("a", [placeOf(first)]), modelAt("b", [far]));
    expect(left).toEqual([]);
    expect(placed.map((one) => one.houses)).toEqual([[first], [houses.length + 7]]);
  });

  it("belongs to the first of two, and never to a landmark or to nothing", () => {
    const two: [number, number][] = [placeOf(first), placeOf(neighbour)];
    const mosque = landmarks
      .filter(({ shows }) => shows === "model")
      .map((one) => spotOfLandmark(one, sites, ground))
      .find((spot) => spot?.parts.length)!;
    const { placed, left } = places(
      modelAt("both", two),
      modelAt("late", [placeOf(neighbour)]),
      modelAt("landmark", [mosque.at]),
      modelAt("mixed", [placeOf(first), mosque.at]),
      modelAt("desert", [[3900, 3900]]),
      modelAt("painted", [placeOf([...town.given.keys()][0]!)]),
    );
    expect(placed.map(({ model, houses }) => [model.id, houses])).toEqual([
      ["both", [first, neighbour]],
    ]);
    expect(left).toEqual([
      { id: "late", why: "occupied" },
      { id: "landmark", why: "landmark" },
      { id: "mixed", why: "landmark" },
      { id: "desert", why: "house" },
      { id: "painted", why: "occupied" },
    ]);
  });
});

describe("a published model in the town", () => {
  const given = (file: Uint8Array): Given => ({ id: "a", at: placeOf(first), ...readShape(file) });

  it("stands on the ground, and closes the walls that its neighbours had left out", () => {
    const { shape, tops } = drawModel(given(block([3, 5, 3])), [first], town, outside);
    // More than the block: the walls of the neighbours.
    expect(shape.index.length).toBeGreaterThan(36);
    expect(tops[0]).toBeCloseTo(land(...placeOf(first)) + 5, 1);
    const alone = houses[first]!.beside.filter((one) => one >= 0);
    const without = drawModel(given(block([3, 5, 3])), [first], town, outside, new Set(alone));
    expect(without.shape.index.length).toBe(36);
  });

  it("takes the place of one house in a shape of many, and gives it back", () => {
    const solid = drawHouses([first, neighbour], houses, town.designs, land, 1, town.given);
    const before = solid.index.slice();
    const index = new BufferAttribute(solid.index.slice(), 1);
    const stop = cut(index, solid, "ksar");
    replace({ ksar: new Set([first]), outside: new Set([neighbour]) });
    const drawn = (list: ArrayLike<number>) => {
      let count = 0;
      for (let i = 0; i < list.length; i += 3) if (list[i] !== list[i + 1]) count++;
      return count;
    };
    const only = drawHouses([neighbour], houses, town.designs, land, 1, town.given);
    expect(drawn(index.array)).toBe(drawn(only.index));
    replace({ ksar: new Set(), outside: new Set() });
    expect(index.array).toEqual(before);
    stop();
    replace({ ksar: new Set([first]), outside: new Set() });
    expect(index.array).toEqual(before);
    replace({ ksar: new Set(), outside: new Set() });
  });

  it("stops a visitor as high as it is", () => {
    const obstacles = obstaclesOf(town, outside, { streets, ring: ksar, islands }, landmarks);
    const { barriers } = obstacles;
    const [stair, at] = [...obstacles.stairs][0]!;
    const usual = [barriers[stair]!.high, barriers[at]!.high];
    const fences = new Fences();
    // The heights can be known before the walls.
    fences.change(new Map([[stair, 999]]));
    fences.know(obstacles);
    expect(barriers[stair]!.high).toBe(999);
    expect(barriers[at]!.high).toBe(-Infinity);
    fences.change(new Map());
    expect([barriers[stair]!.high, barriers[at]!.high]).toEqual(usual);
    // Houses outside are counted behind those of the ksar.
    fences.change(new Map([[houses.length + 3, 777]]));
    expect(barriers[houses.length + 3]!.high).toBe(777);
    expect(areaOf(barriers[houses.length + 3]!.ring)).toBeCloseTo(areaOf(outside[3]!.ring), 3);
  });
});

describe("what is drawn of many published models", () => {
  const all = outside.slice(0, 200).map((house, i) => {
    const at = centreOf(house.ring);
    return {
      model: { ...modelAt(String(i), [at]), triangles: { fine: 10_000, middle: 2_000, far: 400 } },
      houses: [houses.length + i],
      top: [at[0], house.top, at[1]] as [number, number, number],
    };
  });
  const eye = [all[0]!.model.at[0], all[0]!.top[1], all[0]!.model.at[1]] as const;

  it("never becomes too much, and the nearest one is the finest", () => {
    const chosen = choose(all, eye);
    const sum = chosen.reduce((so, { one, form }) => so + one.model.triangles[form], 0);
    expect(sum).toBeLessThanOrEqual(MOST);
    expect(chosen[0]).toMatchObject({ form: "fine", away: 0 });
    expect(new Set(chosen.map(({ one }) => one.model.id)).size).toBe(chosen.length);
  });

  it("does not change while somebody stands at an edge", () => {
    const one = all.slice(0, 1);
    const beside = (metres: number) => [eye[0] + metres, eye[1], eye[2]] as const;
    expect(choose(one, beside(60))[0]!.form).toBe("middle");
    expect(choose(one, beside(60), new Map([["0", "fine"]]))[0]!.form).toBe("fine");
    expect(choose(one, beside(80), new Map([["0", "fine"]]))[0]!.form).toBe("middle");
    expect(choose(one, beside(2000))).toEqual([]);
  });
});
