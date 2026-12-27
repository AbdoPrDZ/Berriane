import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { project } from "../../ui/src/core/camera-fit.ts";
import { fitPhoto, inWidths } from "../../ui/src/core/photo-fit.ts";
import {
  areaOf,
  inside,
  joined,
  signedArea,
  triangles,
  type Point,
} from "../../ui/src/core/shapes.ts";
import { toPlace } from "../../ui/src/core/place.ts";
import { landmarkDatabase, photoRecords } from "../../ui/src/data/schemas.ts";
import { drawLandmarks } from "../../ui/src/world/landmarks/draw.ts";
import * as kafHamouda from "../../ui/src/world/landmarks/kaf-hamouda-minaret.ts";
import { profileOf, TALL } from "../../ui/src/world/landmarks/old-minaret.ts";
import { MODELS } from "../../ui/src/world/landmarks/registry.ts";
import type { Solid } from "../../ui/src/world/shapes/builder.ts";
import { widthAt } from "../../ui/src/world/shapes/tower.ts";
import { ground, root, sites, town } from "../support/town.ts";

const read = (path: string) => JSON.parse(readFileSync(join(root, path), "utf8")) as unknown;
const { landmarks } = landmarkDatabase.parse(read("data/landmarks.json"));
const drawn = drawLandmarks(town);
const one = (id: string) => drawn.find((landmark) => landmark.id === id)!;

const heights = ({ position }: Solid) => position.filter((_, i) => i % 3 === 1);

/** How far a shape reaches in a direction of the map at a height: its outline as seen from the side. */
function reachAt({ position, index }: Solid, [x, z]: Point, y: number): [number, number] {
  let [low, high] = [Infinity, -Infinity];
  for (let k = 0; k < index.length; k += 3)
    for (let side = 0; side < 3; side++) {
      const [a, b] = [index[k + side]! * 3, index[k + ((side + 1) % 3)]! * 3];
      const [ay, by] = [position[a + 1]!, position[b + 1]!];
      if (ay === by || (ay > y && by > y) || (ay < y && by < y)) continue;
      const t = (y - ay) / (by - ay);
      const at = (k: number) => position[a + k]! + (position[b + k]! - position[a + k]!) * t;
      const along = at(0) * x + at(2) * z;
      low = Math.min(low, along);
      high = Math.max(high, along);
    }
  return [low, high];
}

describe("shapes with holes", () => {
  it("are filled completely, and the holes stay free", () => {
    const outline: Point[] = [
      [0, 0],
      [12, 0],
      [12, 6],
      [9, 6],
      [9, 5],
      [0, 6],
    ];
    const square = (x: number, z: number, size: number): Point[] => [
      [x, z],
      [x + size, z],
      [x + size, z + size],
      [x, z + size],
    ];
    const holes = [
      square(1, 1, 1),
      square(3, 3, 1.5),
      square(3, 1, 1),
      square(6, 2, 2),
      square(10, 1, 1),
    ];
    const ring = joined(outline, holes);
    const list = triangles(ring);
    let sum = 0;
    for (let i = 0; i < list.length; i += 3) {
      const corners = [0, 1, 2].map((k) => ring[list[i + k]!]!);
      const size = signedArea(corners);
      expect(size).toBeGreaterThan(-1e-9);
      sum += size;
      const middle: Point = [
        (corners[0]![0] + corners[1]![0] + corners[2]![0]) / 3,
        (corners[0]![1] + corners[1]![1] + corners[2]![1]) / 3,
      ];
      if (size > 1e-6) expect(holes.some((hole) => inside(middle, hole))).toBe(false);
    }
    const free = holes.reduce((all, hole) => all + areaOf(hole), 0);
    expect(sum).toBeCloseTo(areaOf(outline) - free, 6);
  });
});

describe("the old minaret", () => {
  const { shapes, marks } = one("old-minaret");
  const foot = ground.at(69, -135.5);
  const profile = profileOf(foot);

  it("is as high as published", () => {
    const { dimensions } = landmarks.find(({ id }) => id === "old-minaret") as unknown as {
      dimensions: { published: { height_m: number } };
    };
    expect(TALL).toBe(dimensions.published.height_m);
    for (const shape of shapes) expect(Math.max(...heights(shape)) - foot).toBeCloseTo(TALL, 1);
  });

  it("has the widths that were measured in the photographs", () => {
    const { derived } = (
      landmarks.find(({ id }) => id === "old-minaret") as unknown as {
        dimensions: { derived: { terraceWallToTips_m: number; profile: [number, number][] } };
      }
    ).dimensions;
    const turn = (8 * Math.PI) / 180;
    for (const [down, wide] of derived.profile) {
      const y = foot + TALL - down * derived.terraceWallToTips_m;
      // Away from the openings, which lie at the first height.
      const [low, high] = reachAt(shapes[2]!, [Math.cos(turn), -Math.sin(turn)], y);
      expect(Math.abs(high - low - wide * derived.terraceWallToTips_m)).toBeLessThan(0.05);
    }
  });

  it("keeps its outline in all forms", () => {
    for (const way of [
      [1, 0],
      [0, 1],
      [Math.SQRT1_2, Math.SQRT1_2],
    ] as Point[])
      for (let up = 1; up < TALL - 0.4; up += 0.7) {
        if (Math.abs(TALL - 1.9 - up) < 0.45) continue; // the loudspeakers
        const [fine, ...rest] = shapes.map((shape) => reachAt(shape, way, foot + up));
        const wide = fine![1] - fine![0];
        for (const other of rest)
          for (const side of [0, 1] as const)
            expect(Math.abs(other[side] - fine![side])).toBeLessThan(Math.max(0.02 * wide, 0.03));
      }
  });

  it("has the outline that the photograph from the roof shows", () => {
    const { photos } = photoRecords.parse(read("data/photos.json"));
    const photo = photos.find(({ id }) => id === "barbora-roof")!;
    const { eye } = fitPhoto(photo, (x, z) => ground.at(x, z));
    const { position, index } = shapes[0]!;
    const seen = Array.from(
      { length: position.length / 3 },
      (_, i) =>
        project(eye, [position[i * 3]!, position[i * 3 + 1]!, position[i * 3 + 2]!]) ?? [9, 9],
    );
    const row = (y: number) => (y - photo.size[1]! / 2) / photo.size[0]!;
    const tips = Math.min(...seen.map((p) => p[1]!));
    expect(Math.abs(tips - row(photo.outline!.tips))).toBeLessThan(0.015);
    for (const [left, right, y] of photo.outline!.rows) {
      const v = row(y!);
      let [low, high] = [Infinity, -Infinity];
      for (let k = 0; k < index.length; k++) {
        const [a, b] = [index[k]!, index[k % 3 === 2 ? k - 2 : k + 1]!].map((i) => seen[i]!) as [
          Point,
          Point,
        ];
        if (a[1] > v === b[1] > v) continue;
        const u = a[0] + ((b[0] - a[0]) * (v - a[1])) / (b[1] - a[1]);
        [low, high] = [Math.min(low, u), Math.max(high, u)];
      }
      expect(Math.abs(low - inWidths(photo.size, left!)[0])).toBeLessThan(0.015);
      expect(Math.abs(high - inWidths(photo.size, right!)[0])).toBeLessThan(0.015);
    }
  });

  it("marks what is not certain", () => {
    expect(marks.length).toBeGreaterThan(0);
    expect(profile.at(-1)![0]).toBeCloseTo(foot + TALL, 5);
  });
});

describe("the two minarets", () => {
  it("differ in outline by much more than either was measured wrong", () => {
    const [old, kaf] = [profileOf(0), kafHamouda.profileOf(0)];
    // Half the width at the same share of the height, as a share of the height.
    const shares = [0.1, 0.3, 0.5, 0.7, 0.9].map((t) => [
      widthAt(old, t * TALL) / TALL,
      widthAt(kaf, t * kafHamouda.TALL) / kafHamouda.TALL,
    ]);
    // The limit of the old minaret against its photographs is 1.5 %.
    for (const [a, b] of shares.slice(0, 4)) expect(a! - b!).toBeGreaterThan(0.015);
    expect(kafHamouda.TALL / TALL).toBeGreaterThan(1.5);
  });
});

/** Not one building: these are parts of the ground, the plants or the houses. */
const WIDE = new Set(["ksar", "palm-grove", "wadis"]);

describe("every landmark", () => {
  it("has its own model when its place is known, and is not drawn when it is not", () => {
    for (const { id, model, position } of landmarks) {
      const known = position.lat !== null;
      if (id in MODELS) {
        expect(known, `${id} has no place`).toBe(true);
        expect(model, id).toMatch(/^dedicated/);
      } else
        expect(known && /^dedicated/.test(model) && !WIDE.has(id), `${id} is not built`).toBe(
          false,
        );
    }
  });

  it("lies where the database says", () => {
    for (const { id, middle, reach } of drawn) {
      const { lat, lon } = landmarks.find((landmark) => landmark.id === id)!.position;
      const { x, z } = toPlace(lat!, lon!);
      const far = Math.hypot(middle[0] - x, middle[2] - z);
      expect(far, id).toBeLessThan(Math.max(6, reach * 0.6));
    }
  });

  it("shares its shape with no other one", () => {
    const seen = new Map<string, string>();
    for (const { id, shapes } of drawn) {
      const { position } = shapes[2]!;
      const size = [0, 1, 2].map((k) => {
        const all = position.filter((_, i) => i % 3 === k);
        return (Math.max(...all) - Math.min(...all)).toFixed(0);
      });
      const key = `${shapes[2]!.index.length} ${size.join(" ")}`;
      expect(seen.get(key), `${id} looks like ${seen.get(key)}`).toBeUndefined();
      seen.set(key, id);
    }
  });

  it("belongs to the database, and its marks point to a sentence there", () => {
    for (const { id, marks } of drawn) {
      const known = landmarks.find((landmark) => landmark.id === id);
      expect(known, id).toBeDefined();
      for (const { about } of marks) expect(about).toBeLessThan(known!.uncertain?.length ?? 0);
    }
  });

  it("says what is uncertain, unless both its place and its look are sure", () => {
    for (const { id, position, appearance, uncertain } of landmarks)
      if (position.confidence !== "sure" || appearance.confidence !== "photographed")
        expect(uncertain?.length ?? 0, id).toBeGreaterThan(0);
  });

  it("stands on its ground and has clean shapes", () => {
    for (const { id, shapes, views } of drawn) {
      const place = sites[id]!;
      const all = place.flatMap(({ shape }) => shape[0]!);
      // Steps, ramps and pavements lie before the walls.
      const box = [0, 1].map((k) => [
        Math.min(...all.map((p) => p[k as 0 | 1])) - 5,
        Math.max(...all.map((p) => p[k as 0 | 1])) + 5,
      ]);
      for (const { position, normal } of shapes) {
        expect(position.every(Number.isFinite), id).toBe(true);
        for (let i = 0; i < position.length; i += 3) {
          expect(position[i]! >= box[0]![0]! && position[i]! <= box[0]![1]!, id).toBe(true);
          expect(position[i + 2]! >= box[1]![0]! && position[i + 2]! <= box[1]![1]!, id).toBe(true);
        }
        expect(normal.some(Number.isNaN), id).toBe(false);
      }
      expect(town.models[id]!.barriers.length, id).toBeGreaterThan(0);
      expect(views.length, id).toBeGreaterThan(0);
    }
  });

  it("stays within its share of the triangles", () => {
    const count = (detail: number) => drawn.map(({ shapes }) => shapes[detail]!.index.length / 3);
    // One landmark close by, the others further away.
    const [fine, middle, coarse] = [0, 1, 2].map(count);
    expect(Math.max(...fine!)).toBeLessThan(45_000);
    expect(Math.max(...middle!)).toBeLessThan(12_000);
    expect(coarse!.reduce((sum, value) => sum + value, 0)).toBeLessThan(40_000);
    expect(Object.keys(MODELS)).toHaveLength(drawn.length);
  });
});
