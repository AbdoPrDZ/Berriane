import { readFileSync } from "node:fs";
import { join } from "node:path";
import { PerspectiveCamera } from "three";
import { describe, expect, it } from "vitest";
import { plantGrove } from "../../scripts/geo/grove.ts";
import { Raster } from "../../scripts/geo/raster.ts";
import { project } from "../../ui/src/core/camera-fit.ts";
import { Ground } from "../../ui/src/core/ground.ts";
import { fitPhoto } from "../../ui/src/core/photo-fit.ts";
import { BUSH, packGrove, PALMS, readGrove } from "../../ui/src/core/plants.ts";
import { distance, inside, nearestOn, type Point } from "../../ui/src/core/shapes.ts";
import { StreetMap } from "../../ui/src/core/streets.ts";
import { photoRecords, plantRules } from "../../ui/src/data/schemas.ts";
import { drawGardens, gardenBarriers, SEEN } from "../../ui/src/world/vegetation/gardens.ts";
import { GroveMeshes } from "../../ui/src/world/vegetation/grove-meshes.ts";
import {
  ground,
  grove,
  houses,
  ksar,
  open,
  root,
  sites,
  streetMap,
  wadis,
} from "../support/town.ts";

const { plants, walls, wells, weirs, stones } = grove;
const rules = plantRules.parse(JSON.parse(readFileSync(join(root, "data/plants.json"), "utf8")));
const palms = plants.filter(({ kind }) => kind < PALMS);
const land = (x: number, z: number) => ground.at(x, z);
/** Metres to the middle of the nearest wadi bed, less half its width. */
const fromBed = (p: Point) =>
  Math.min(
    ...wadis.flatMap(({ line, width }) =>
      line.slice(1).map((b, i) => nearestOn(p, line[i]!, b).far - width / 2),
    ),
  );

describe("the plants", () => {
  it("stand in no street and in no house", () => {
    const rings = [
      ...houses.map(({ ring }) => ring),
      // The hedge of the cemetery Ben Zeaker is named in the data. Trees stand in gardens and in the courts of schools.
      ...Object.entries(sites)
        .filter(([id]) => id !== "ben-zeaker-cemetery")
        .flatMap(([, parts]) => parts.filter(({ what }) => !/^Garden|court|ground/i.test(what)))
        .map(({ shape }) => shape[0]!),
    ];
    const near = rings.map((ring) => ({
      ring,
      reach: Math.max(...ring.map((p) => distance(p, ring[0]!))),
    }));
    for (const { at } of plants) {
      expect(streetMap.clear(at, 4), `plant at ${at.join(", ")}`).toBeGreaterThan(0.3);
      const hit = near.some(
        ({ ring, reach }) => distance(ring[0]!, at) <= reach && inside(at, ring),
      );
      expect(hit, `plant at ${at.join(", ")}`).toBe(false);
    }
  });

  it("leave the beds of the wadis to the bushes", () => {
    for (const { at, kind } of plants)
      if (kind !== BUSH) expect(fromBed(at), at.join(", ")).toBeGreaterThan(0.5);
  });

  it("fill the open ground of the ksar only in its gardens", () => {
    const gardens = open.filter(({ kind }) => kind === "garden").flatMap(({ shapes }) => shapes);
    const inKsar = palms.filter(({ at }) => inside(at, ksar));
    expect(inKsar.length).toBeGreaterThan(10);
    const loose = inKsar.filter(({ at }) => !gardens.some(([ring]) => inside(at, ring as Point[])));
    // Only those that the data names: at Lalla Sahla and in the yard of the new El Feth school.
    const named = rules.single.filter(({ kind }) => kind === "palm");
    const others = loose.filter(({ at }) => !named.some((one) => distance(one.at, at) < 0.5));
    expect(others).toEqual([]);
  });

  it("are as many as the picture is green", () => {
    const { x0, z0, step, nx, nz, cells } = ground.green;
    const SIDE = 10;
    const count = new Map<string, number>();
    for (const { at, kind } of plants) {
      if (kind === BUSH) continue;
      const key = `${Math.floor((at[0] - x0) / step / SIDE)},${Math.floor((at[1] - z0) / step / SIDE)}`;
      count.set(key, (count.get(key) ?? 0) + 1);
    }
    const pairs: [green: number, number: number][] = [];
    for (let j = 0; j + SIDE <= nz; j += SIDE)
      for (let i = 0; i + SIDE <= nx; i += SIDE) {
        const at: Point = [x0 + (i + SIDE / 2) * step, z0 + (j + SIDE / 2) * step];
        // In the ksar the picture shows the shade of the alleys.
        if (ksar.some((p) => distance(p, at) < 100) || inside(at, ksar)) continue;
        let green = 0;
        for (let v = 0; v < SIDE; v++)
          for (let u = 0; u < SIDE; u++) green += cells[(j + v) * nx + i + u]! / 255;
        pairs.push([green / SIDE ** 2, count.get(`${i / SIDE},${j / SIDE}`) ?? 0]);
      }
    // Each pair is one hectare.
    const mean = (some: typeof pairs, k: 0 | 1) =>
      some.reduce((sum, one) => sum + one[k], 0) / some.length;
    const [bare, full] = [pairs.filter(([g]) => g < 0.02), pairs.filter(([g]) => g > 0.6)];
    expect(full.length).toBeGreaterThan(10);
    expect(mean(bare, 1)).toBeLessThan(1);
    expect(mean(full, 1)).toBeGreaterThan(110);
    expect(mean(full, 1)).toBeLessThan(280);
    const [g, n] = [mean(pairs, 0), mean(pairs, 1)];
    const sum = (f: (one: [number, number]) => number) =>
      pairs.reduce((all, one) => all + f(one), 0);
    const like =
      sum(([a, b]) => (a - g) * (b - n)) /
      Math.sqrt(sum(([a]) => (a - g) ** 2) * sum(([, b]) => (b - n) ** 2));
    expect(like).toBeGreaterThan(0.9);
  });

  it("reach as high in the panorama of 2018 as the real ones", () => {
    const { photos } = photoRecords.parse(
      JSON.parse(readFileSync(join(root, "data/photos.json"), "utf8")),
    );
    const photo = photos.find(({ id }) => id === "panorama-2018")!;
    const { eye } = fitPhoto(photo, land);
    // The young leaves stand upright, about two metres above the heart.
    const tops = palms.flatMap(({ at, tall }) => {
      // Those further away are hidden behind the ksar.
      if (Math.hypot(at[0] - eye.x, at[1] - eye.z) > 640) return [];
      const seen = project(eye, [at[0], land(...at) + tall + 2, at[1]]);
      return seen ? [seen] : [];
    });
    const [wide, high] = photo.size as [number, number];
    const off = photo.grove!.map(([px, py]) => {
      const u = (px! - wide / 2) / wide;
      const near = tops.filter(([a]) => Math.abs(a - u) < 0.03).map(([, v]) => v);
      return Math.abs(Math.min(...near) - (py! - high / 2) / wide);
    });
    expect(off.reduce((sum, one) => sum + one, 0) / off.length).toBeLessThan(0.02);
  });
});

describe("the gardens", () => {
  it("leave the streets free", () => {
    for (const { line } of walls)
      for (const p of line) expect(streetMap.clear(p, 4), p.join(", ")).toBeGreaterThan(0);
    for (const { at } of wells) expect(streetMap.clear(at, 6)).toBeGreaterThan(2);
    for (const { at } of stones) expect(streetMap.clear(at, 4)).toBeGreaterThan(0.5);
  });

  it("have low dams that reach from bank to bank", () => {
    expect(weirs.length).toBeGreaterThan(2);
    for (const { line, tall } of weirs) {
      const [a, b] = line;
      const middle: Point = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      const deep = Math.min(land(...a), land(...b)) - land(...middle);
      expect(deep).toBeGreaterThan(0.7);
      // Water runs over it before it leaves the bed.
      expect(tall).toBeLessThan(deep + 0.6);
    }
  });

  it("stop a visitor at walls, wells and trunks", () => {
    const barriers = gardenBarriers(grove, land);
    for (const { ring, low, high } of barriers) {
      expect(ring.length).toBeGreaterThanOrEqual(3);
      expect(high).toBeGreaterThan(low);
    }
    const [well] = wells;
    expect(barriers.some(({ ring }) => inside(well!.at, ring))).toBe(true);
  });
});

describe("the file of the plants", () => {
  it("gives back what was put in", () => {
    const again = readGrove(packGrove(grove));
    // The plants are sorted again, and a place on the edge of a row may change it.
    const rows = (some: typeof plants) => some.map((one) => JSON.stringify(one)).sort();
    expect(rows(again.plants)).toEqual(rows(plants));
    expect({ ...again, plants: [] }).toEqual({ ...grove, plants: [] });
  });

  it("is the same after every run", () => {
    const green = new Raster(-100, -100, 100, 100, 10);
    green.cells.fill(0.8);
    const flat = {
      x0: -200,
      z0: -200,
      step: 100,
      nx: 5,
      nz: 5,
      heights: new Float32Array(25).fill(500),
    };
    const input = {
      green,
      ground: new Ground([flat], { ...flat, cells: new Uint8Array(25) }),
      streets: new StreetMap([]),
      wadis: [
        {
          width: 14,
          line: [
            [-90, 20],
            [90, 30],
          ] as Point[],
        },
      ],
      built: [
        [
          [0, -40],
          [20, -40],
          [20, -20],
          [0, -20],
        ],
      ] as Point[][],
      ksar: [
        [900, 900],
        [910, 900],
        [910, 910],
      ] as Point[],
      gardens: [],
      rules: { notGreen: [], dense: [], rows: [], single: [], lines: [] },
    } as unknown as Parameters<typeof plantGrove>[0];
    const [one, two] = [plantGrove(input), plantGrove(input)];
    expect(one.plants.length).toBeGreaterThan(300);
    expect(packGrove(one)).toEqual(packGrove(two));
    for (const { at, kind } of one.plants) {
      expect(inside(at, input.built[0]!)).toBe(false);
      if (kind !== BUSH) expect(nearestOn(at, [-90, 20], [90, 30]).far).toBeGreaterThan(7);
    }
  });
});

describe("the budget of the grove", () => {
  const meshes = new GroveMeshes(plants.map((one) => ({ ...one, foot: land(...one.at) })));
  const gardens = drawGardens(grove, land).map(({ shape }) => {
    const { position, index } = shape;
    const points = Array.from(
      { length: position.length / 3 },
      (_, i) => [position[i * 3]!, position[i * 3 + 2]!] as Point,
    );
    const middle: Point = [
      (Math.min(...points.map(([x]) => x).slice(0, 60000)) +
        Math.max(...points.map(([x]) => x).slice(0, 60000))) /
        2,
      (Math.min(...points.map(([, z]) => z).slice(0, 60000)) +
        Math.max(...points.map(([, z]) => z).slice(0, 60000))) /
        2,
    ];
    return {
      middle,
      reach: Math.max(...points.map((p) => distance(p, middle)).slice(0, 60000)),
      triangles: index.length / 3,
    };
  });
  const camera = new PerspectiveCamera(55, 16 / 9, 0.1, 20_000);
  const costOf = (x: number, y: number, z: number, to: [number, number, number]) => {
    camera.position.set(x, y, z);
    camera.lookAt(...to);
    camera.updateMatrixWorld();
    meshes.choose(camera.matrixWorld, camera.projectionMatrix, "base");
    const near = meshes.cost();
    const some = gardens.filter(({ middle, reach }) => distance(middle, [x, z]) - reach < SEEN);
    return {
      // Every far plant is two pictures.
      triangles:
        near.triangles + plants.length * 4 + some.reduce((sum, one) => sum + one.triangles, 0),
      calls: near.calls + 6 + some.length,
    };
  };

  it("is kept from above", () => {
    for (const [x, z] of [
      [60, 900],
      [420, 100],
      [-600, -300],
    ] as const)
      for (const high of [60, 250, 600]) {
        const { triangles, calls } = costOf(x, land(x, z) + high, z, [60, 540, 0]);
        expect(triangles).toBeLessThan(180_000);
        expect(calls).toBeLessThanOrEqual(26);
      }
  });

  it("is kept on foot, wherever one stands in it", () => {
    let most = { triangles: 0, calls: 0 };
    for (let i = 0; i < palms.length; i += 150) {
      const [x, z] = palms[i]!.at;
      const eye = land(x, z) + 1.65;
      for (let turn = 0; turn < 4; turn++) {
        const way = (turn * Math.PI) / 2;
        const cost = costOf(x + 1.5, eye, z, [x + 50 * Math.sin(way), eye, z + 50 * Math.cos(way)]);
        most = {
          triangles: Math.max(most.triangles, cost.triangles),
          calls: Math.max(most.calls, cost.calls),
        };
      }
    }
    expect(most.triangles).toBeLessThan(180_000);
    // The trees along the main road make one or two drawings more in the lower gardens.
    expect(most.calls).toBeLessThanOrEqual(28);
  });
});
