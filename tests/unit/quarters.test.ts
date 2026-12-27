import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { zoneRule } from "../../scripts/geo/quarters.ts";
import { readOutlines } from "../../scripts/geo/sources.ts";
import { packQuarters, readQuarters, type Quarter } from "../../ui/src/core/houses.ts";
import { toPlace } from "../../ui/src/core/place.ts";
import {
  areaOf,
  boxOf,
  centreOf,
  distance,
  inside,
  nearestOn,
  pointsOn,
  signedArea,
  type Point,
} from "../../ui/src/core/shapes.ts";
import { outlineList, quarterRules } from "../../ui/src/data/schemas.ts";
import { ZONES } from "../../ui/src/lighting/frames.ts";
import { BAYS, lotsOf, VARIANTS } from "../../ui/src/world/architecture/town/bays.ts";
import { drawPart, GONE, tilesOf } from "../../ui/src/world/architecture/town/tiles.ts";
import { drawFronts } from "../../ui/src/world/architecture/town/fronts.ts";
import { drawSimple } from "../../ui/src/world/architecture/town/simple.ts";
import type { Solid } from "../../ui/src/world/shapes/builder.ts";
import { drawRoad, lampsOf } from "../../ui/src/world/streets/road.ts";
import {
  ground,
  grove,
  houses,
  islands,
  ksar,
  outside,
  root,
  streetMap,
  streets,
} from "../support/town.ts";

const read = (file: string) => JSON.parse(readFileSync(join(root, file), "utf8")) as unknown;
const list = outlineList.parse(read("data/outlines.json"));
const rules = quarterRules.parse(read("data/quarters.json"));
const at = (x: number, z: number) => ground.at(x, z);
const triangles = ({ index }: Solid) => index.length / 3;

/** Finds the houses around a place. */
const CELL = 40;
const cells = new Map<string, number[]>();
outside.forEach(({ ring }, i) => {
  const { x0, x1, z0, z1 } = boxOf(ring);
  for (let x = Math.floor(x0 / CELL); x <= Math.floor(x1 / CELL); x++)
    for (let z = Math.floor(z0 / CELL); z <= Math.floor(z1 / CELL); z++) {
      const key = `${x},${z}`;
      cells.set(key, [...(cells.get(key) ?? []), i]);
    }
});
const around = ([x, z]: Point) =>
  cells.get(`${Math.floor(x / CELL)},${Math.floor(z / CELL)}`) ?? [];
const edge = (p: Point, ring: Point[]) =>
  Math.min(...ring.map((a, k) => nearestOn(p, a, ring[(k + 1) % ring.length]!).far));

describe("the found outlines", () => {
  const left = Object.values(list.left).flatMap(({ outlines }) => outlines);

  it("are all drawn, or listed with a reason", () => {
    const drawn = Object.values(list.drawn).reduce((sum, { count }) => sum + count, 0);
    expect(list.total).toBe(9464);
    expect(new Set(left).size).toBe(left.length);
    expect(drawn + left.length).toBe(list.total);
    for (const { reason, outlines } of Object.values(list.left)) {
      expect(reason.length).toBeGreaterThan(10);
      expect(outlines.length).toBeGreaterThan(0);
    }
  });

  // Needs the collected maps, which a clean copy does not have.
  it.runIf(existsSync(join(root, "assets/download/maps")))(
    "have a house in their place if they are not listed",
    () => {
      const gone = new Set(left);
      const all = readOutlines();
      expect(all).toHaveLength(list.total);
      const wrong = all.flatMap((ring, id) => {
        if (gone.has(id)) return [];
        // The outlines were moved by up to 7 m to fit the streets. The middle of a school with a yard may be open.
        const isThere = ([x, z]: Point) =>
          [-7, 0, 7]
            .flatMap((dx) => [-7, 0, 7].flatMap((dz) => around([x + dx, z + dz])))
            .some((i) => inside([x, z], outside[i]!.ring) || edge([x, z], outside[i]!.ring) < 7);
        return [centreOf(ring), ...ring].some(isThere) ? [] : [`${id} at ${ring[0]!.join(", ")}`];
      });
      expect(wrong).toEqual([]);
    },
  );
});

describe("the houses outside the ksar", () => {
  it("stand on no street, not in the ksar and not in each other", { timeout: 30_000 }, () => {
    const wrong: string[] = [];
    outside.forEach(({ ring }, i) => {
      const { x0, x1, z0, z1 } = boxOf(ring);
      const step = Math.max(1.8, (x1 - x0) / 10, (z1 - z0) / 10);
      for (let x = x0; x < x1; x += step)
        for (let z = z0; z < z1; z += step) {
          const p: Point = [x, z];
          if (!inside(p, ring) || edge(p, ring) < 0.25) continue;
          if (streetMap.clear(p, 14) < -0.35) wrong.push(`${i} stands on a street at ${x}, ${z}`);
          if (inside(p, ksar)) wrong.push(`${i} stands in the ksar`);
          for (const k of around(p))
            if (k !== i && inside(p, outside[k]!.ring)) wrong.push(`${i} stands on house ${k}`);
        }
    });
    expect(wrong).toEqual([]);
  });

  it("have a usual size, one to four levels, and a side to go out", () => {
    const own = outside.filter(({ kind }) => kind === "house");
    const areas = own.map(({ ring }) => areaOf(ring)).sort((a, b) => a - b);
    expect(outside.length).toBeGreaterThan(9000);
    expect(areas[Math.floor(areas.length / 2)]).toBeGreaterThan(90);
    expect(areas[Math.floor(areas.length / 2)]).toBeLessThan(160);
    expect(areas[0]).toBeGreaterThan(14);
    for (const { ring, levels, foot, floor, roof, top } of outside) {
      expect(signedArea(ring)).toBeGreaterThan(0);
      expect([1, 2, 3, 4]).toContain(levels);
      expect(foot).toBeLessThan(floor);
      expect(floor).toBeLessThan(roof);
      expect(roof).toBeLessThan(top);
    }
    const shut = outside.filter(({ beside }) => beside.every((one) => one >= 0));
    // Some lie in the middle of a block whose alleys are on no map.
    expect(shut.length).toBeLessThan(outside.length * 0.05);
  });

  it("show each mosque without a name as one plain hall in its place", () => {
    const { mosquesWithoutAName: mosques } = read("data/landmarks.json") as {
      mosquesWithoutAName: { footprint: string; lat: number; lon: number }[];
    };
    expect(mosques.length).toBeGreaterThan(4);
    const wrong = mosques.filter(({ lat, lon }) => {
      const { x, z } = toPlace(lat, lon);
      // Some places mark the plot, and the hall stands in it.
      return !outside.some(
        ({ kind, ring }) =>
          kind === "hall" && areaOf(ring) > 250 && distance(centreOf(ring), [x, z]) < 45,
      );
    });
    expect(wrong).toEqual([]);
  });

  it("are stored without loss, up to the edge of the map", () => {
    const again = readQuarters(packQuarters(outside));
    expect(again).toEqual(outside);
    const far = Math.max(...outside.map(({ ring }) => Math.hypot(...ring[0]!)));
    expect(far).toBeGreaterThan(3500);
  });
});

describe("the zones", () => {
  const near = outside.findIndex(({ zone, kind }) => zone === "fronts" && kind === "house");
  const spot = centreOf(outside[near]!.ring);

  it("follow the distance to the ksar and to landmarks", () => {
    const zone = zoneRule(rules.zones, [
      [
        [2000, 0],
        [2010, 0],
        [2010, 10],
      ],
    ]);
    expect(zone([900, 0])).toBe("fronts");
    expect(zone([1500, 0])).toBe("simple");
    expect(zone([2100, 0])).toBe("fronts");
  });

  it("can be changed in the data, which changes what is drawn", () => {
    const reason = "A test";
    const zone = zoneRule(
      { ...rules.zones, changes: [{ at: spot, within: 5, zone: "simple", reason }] },
      [],
    );
    expect(outside[near]!.zone).toBe("fronts");
    expect(zone(spot)).toBe("simple");
    const changed: Quarter[] = outside.map((one, i) =>
      i === near ? { ...one, zone: zone(centreOf(one.ring)) } : one,
    );
    const of = (all: Quarter[]) => [...tilesOf(all)].find(([, which]) => which.includes(near))![0];
    expect(of(outside)).not.toContain("simple");
    // Its tile is one of those that have no fine form.
    expect(of(changed)).toContain("simple");
    expect(triangles(drawFronts([near], outside, at))).toBeGreaterThan(
      2 * triangles(drawSimple([near], outside)),
    );
  });
});

describe("the drawn town", () => {
  const PARTS = 4;
  const tiles = Array.from({ length: PARTS }, (_, i) => drawPart(outside, i, PARTS)).flat();

  it("shows every house once", () => {
    expect([...tilesOf(outside).values()].flat().sort((a, b) => a - b)).toEqual(
      outside.map((_, i) => i),
    );
    expect(tiles).toHaveLength(tilesOf(outside).size);
  });

  // Every house is drawn in its fine form here.
  it("keeps its share of the budget, from above and in a street", { timeout: 30_000 }, () => {
    const simple = tiles.reduce((sum, { shape }) => sum + triangles(shape), 0);
    expect(simple).toBeLessThan(300_000);
    const fine = [...tilesOf(outside)]
      .filter(([key]) => !key.includes("simple"))
      .map(([, which]) => ({
        box: boxOf(which.flatMap((i) => outside[i]!.ring)),
        count: triangles(drawFronts(which, outside, at)),
      }));
    // What a picture 100 degrees wide holds at each place, whichever way it looks.
    let most = 0;
    const places = streets
      .filter(({ kind }) => kind !== "track")
      .flatMap(({ line }) => pointsOn(line, 25));
    for (const [x, z] of places) {
      const near = fine.flatMap(({ box: { x0, x1, z0, z1 }, count }) => {
        const away = Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1));
        if (away > GONE) return [];
        const [dx, dz] = [(x0 + x1) / 2 - x, (z0 + z1) / 2 - z];
        const [long, reach] = [Math.hypot(dx, dz), Math.hypot(x1 - x0, z1 - z0) / 2];
        const half = long > reach ? Math.asin(reach / long) : Math.PI;
        return [{ turn: Math.atan2(dx, dz), half, count }];
      });
      if (near.reduce((sum, { count }) => sum + count, 0) <= most) continue;
      for (let turn = 0; turn < Math.PI * 2; turn += Math.PI / 6) {
        const sum = near.reduce((all, tile) => {
          const off = Math.abs(Math.atan2(Math.sin(tile.turn - turn), Math.cos(tile.turn - turn)));
          return off - tile.half < Math.PI / 3.6 ? all + tile.count : all;
        }, 0);
        most = Math.max(most, sum);
      }
    }
    // The whole picture may have 800,000. What houses hide is left out besides.
    expect(most).toBeLessThan(400_000);
  });

  it("draws the same lots for a bay from far away as from close by", () => {
    // The far form gets its windows from the graphics card. Its sums are read here, and done in whole numbers.
    const [, first, second, third] = /uint h = (.+?);\s+h = (.+?);\s+h \^= (.+?);/.exec(BAYS) ?? [];
    const sum = (text: string) => {
      const own = text
        .replaceAll("uint(", "BigInt(")
        .replaceAll(/(\d+)u/g, "$1n")
        .replaceAll(/>> (\d+)/g, ">> $1n");
      // eslint-disable-next-line @typescript-eslint/no-implied-eval
      return new Function("h", "bay", "storey", "variant", `return (${own}) & 0xffffffffn`) as (
        h: bigint,
        ...of: number[]
      ) => bigint;
    };
    const [begin, mix, end] = [sum(first!), sum(second!), sum(third!)];
    for (let bay = 0; bay < 80; bay++)
      for (const storey of [0, 1, 2, 3])
        for (let variant = 0; variant < VARIANTS.length; variant++) {
          let h = mix(begin(0n, bay, storey, variant));
          h ^= end(h);
          const lots = lotsOf(bay, storey, variant);
          expect(lots[0]).toBe(Number(h & 255n) / 256);
          expect(lots[3]).toBe(Number((h >> 24n) & 255n) / 256);
        }
  });

  it("lies in the picture of the light where people walk", () => {
    const { x0, z0, nx, nz, step } = ZONES.around;
    const fronts = outside.filter(({ zone }) => zone === "fronts");
    const lit = fronts.filter(({ ring }) => {
      const [x, z] = centreOf(ring);
      return x > x0 && z > z0 && x < x0 + nx * step && z < z0 + nz * step;
    });
    expect(lit.length / fronts.length).toBeGreaterThan(0.5);
  });
});

describe("the main road", () => {
  const rings = [...houses, ...outside].map(({ ring }) => ring);
  const input = { streets, islands, ground, houses: rings, plants: grove.plants };

  it("has lamps that stand beside the road, and in no house", () => {
    const lamps = lampsOf(input);
    expect(lamps.length).toBeGreaterThan(150);
    for (const { at: p } of lamps) {
      expect(streetMap.clear(p, 14)).toBeGreaterThan(0.3);
      expect(around(p).some((i) => inside(p, outside[i]!.ring))).toBe(false);
    }
  });

  it("has kerbs only where houses are near, and few triangles", () => {
    const tiles = drawRoad(input);
    const count = tiles.reduce(
      (sum, { kerbs, lamps }) => sum + triangles(kerbs) + triangles(lamps),
      0,
    );
    expect(count).toBeLessThan(200_000);
    // No house has a kerb inside.
    const wrong = tiles.flatMap(({ kerbs }) => {
      const out: string[] = [];
      for (let k = 0; k < kerbs.position.length; k += 3 * 12) {
        const p: Point = [kerbs.position[k]!, kerbs.position[k + 2]!];
        if (around(p).some((i) => inside(p, outside[i]!.ring) && edge(p, outside[i]!.ring) > 0.4))
          out.push(p.join(", "));
      }
      return out;
    });
    expect(wrong).toEqual([]);
  });

  it("is free of houses over its whole length", () => {
    const main = streets.filter(({ kind }) => kind === "main");
    const wrong = main.flatMap(({ line }) =>
      pointsOn(line, 3).filter((p) => around(p).some((i) => inside(p, outside[i]!.ring))),
    );
    expect(wrong).toEqual([]);
  });
});
