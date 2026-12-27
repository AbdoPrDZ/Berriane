import { describe, expect, it } from "vitest";
import { chanceOf, pick } from "../../ui/src/core/chance.ts";
import { Horizon, roofsOf } from "../../ui/src/core/horizon.ts";
import { areaOf, boxOf, centreOf, pointsOn, type Point } from "../../ui/src/core/shapes.ts";
import { barriersOf, Walls } from "../../ui/src/core/walls.ts";
import { ZONES } from "../../ui/src/lighting/frames.ts";
import { tilesOf } from "../../ui/src/world/architecture/town/tiles.ts";
import { ground, houses, outside, streets } from "../support/town.ts";

const at = (x: number, z: number) => ground.at(x, z);
const horizon = new Horizon(roofsOf(ZONES.around, at, [...houses, ...outside]));
const walls = new Walls([...barriersOf(houses), ...barriersOf(outside)]);
const tiles = [...tilesOf(outside).values()].map((which) => {
  const own = which.map((i) => outside[i]!);
  return {
    own,
    extent: {
      ...boxOf(own.flatMap(({ ring }) => ring)),
      top: Math.max(...own.map(({ top }) => top)),
    },
  };
});

type Spot = [x: number, y: number, z: number];

/** Goes along the line of sight in small steps, and looks whether a house or the ground stands higher. */
function isCovered(from: Spot, to: Spot): boolean {
  const long = Math.hypot(to[0] - from[0], to[2] - from[2]);
  for (let far = 0.5; far < long - 0.3; far += 0.25) {
    const [x, y, z] = from.map((v, i) => v + ((to[i]! - v) * far) / long) as Spot;
    if (walls.over([x, z]) > y || at(x, z) > y) return true;
  }
  return false;
}

describe("what the houses hide", () => {
  const chance = chanceOf(11);
  const places = streets
    .filter(({ kind }) => kind !== "track")
    .flatMap(({ line }) => pointsOn(line, 40))
    .filter((p) => walls.over(p) === -Infinity && Math.hypot(p[0], p[1]) < 1200);
  const visits = Array.from({ length: 25 }, (): Point => pick(places, chance()));

  it("is never seen, and is most of the town for somebody in a street", () => {
    let left = 0;
    const wrong: string[] = [];
    for (const [x, z] of visits) {
      const eye: Spot = [x, at(x, z) + 1.7, z];
      horizon.look(...eye);
      for (const { own, extent } of tiles) {
        if (!horizon.hides(extent)) {
          left++;
          continue;
        }
        for (let k = 0; k < 2; k++) {
          const { ring, top } = pick(own, chance());
          const [cx, cz] = pick(ring, chance());
          if (!isCovered(eye, [cx, top, cz])) wrong.push(`${cx}, ${cz} from ${x}, ${z}`);
        }
      }
    }
    expect(wrong).toEqual([]);
    expect(left / tiles.length / visits.length).toBeLessThan(0.3);
  });

  it("is nothing from high above, from outside of the map and from inside of a house", () => {
    const all = () => tiles.filter(({ extent }) => horizon.hides(extent)).length;
    horizon.look(20, at(20, 20) + 300, 20);
    expect(all()).toBe(0);
    horizon.look(9000, 560, 0);
    expect(all()).toBe(0);
    const largest = outside.reduce((a, b) => (areaOf(b.ring) > areaOf(a.ring) ? b : a));
    const [x, z] = centreOf(largest.ring);
    horizon.look(x, largest.roof - 3, z);
    expect(all()).toBe(0);
  });
});
