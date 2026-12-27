import { describe, expect, it } from "vitest";
import { readAddress, writeOrbit } from "../../ui/src/camera/address.ts";
import {
  CLEAR,
  eyeOf,
  shifted,
  START,
  turned,
  zoomed,
  type Orbit,
} from "../../ui/src/camera/orbit.ts";
import { chanceOf } from "../../ui/src/core/chance.ts";
import { Patches, SMALLEST, SQUARES } from "../../ui/src/core/patches.ts";
import { pointsOn } from "../../ui/src/core/shapes.ts";
import { ground, streets } from "../support/town.ts";

describe("the view from outside", () => {
  it("never goes under the ground", () => {
    const chance = chanceOf(1);
    let orbit: Orbit = START;
    for (let i = 0; i < 20_000; i++) {
      const way = chance();
      if (way < 0.4) orbit = turned(orbit, (chance() - 0.5) * 2, (chance() - 0.5) * 2);
      else if (way < 0.7) orbit = zoomed(orbit, Math.exp((chance() - 0.5) * 2));
      else
        orbit = shifted(orbit, (chance() - 0.5) * orbit.far * 2, (chance() - 0.5) * orbit.far * 2);
      const { eye } = eyeOf(orbit, (x, z) => ground.at(x, z));
      expect(eye.every(Number.isFinite)).toBe(true);
      expect(eye[1] - ground.at(eye[0], eye[2])).toBeGreaterThanOrEqual(CLEAR - 1e-6);
    }
  });

  it("can be written into the address and read again", () => {
    const asked = readAddress(writeOrbit(START));
    expect(asked).toHaveProperty("orbit");
    const { orbit } = asked as { orbit: Orbit };
    for (const key of ["x", "z", "turn", "tilt", "far"] as const)
      expect(orbit[key]).toBeCloseTo(START[key], 1);
    expect(readAddress("#orbit=1,2,3")).toBeUndefined();
    expect(readAddress("#eye=1,2,3,4,5,x")).toBeUndefined();
  });
});

describe("the pieces of ground", () => {
  const patches = new Patches((x, z) => ground.at(x, z));
  const all = new Float32Array(4000);
  const views = [
    { x: 20, y: 700, z: 500 },
    { x: 60, y: 546, z: -160 },
    { x: -2500, y: 900, z: 2000 },
  ];

  it("cover the whole land once", () => {
    for (const eye of views) {
      const count = patches.choose(eye, () => true, all);
      expect(count * 4).toBeLessThan(all.length);
      let area = 0;
      for (let i = 0; i < count; i++) area += all[i * 4 + 2]! ** 2;
      expect(area).toBe((SMALLEST * 2 ** 10) ** 2);
      const chance = chanceOf(3);
      for (let k = 0; k < 300; k++) {
        const [x, z] = [(chance() - 0.5) * 20_000, (chance() - 0.5) * 20_000];
        let hits = 0;
        for (let i = 0; i < count; i++) {
          const [px, pz, size] = [all[i * 4]!, all[i * 4 + 1]!, all[i * 4 + 2]!];
          if (x >= px && x < px + size && z >= pz && z < pz + size) hits++;
        }
        expect(hits).toBe(1);
      }
    }
  });

  it("keep the land within its share of the triangles, even when all of it is seen", () => {
    for (const eye of views) {
      const count = patches.choose(eye, () => true, all);
      // A screen shows about a third of them. The boulders need the rest.
      expect((count * SQUARES * SQUARES * 2) / 3).toBeLessThan(66_000);
    }
  });

  it("have their corners exactly on the finest heights near the visitor", () => {
    const [finest] = ground.grids;
    expect(SMALLEST / SQUARES).toBe(finest!.step);
    // The pieces begin at whole multiples of their size, so the corners meet the cells.
    expect(Math.abs(finest!.x0 % finest!.step)).toBe(0);
    expect(Math.abs(finest!.z0 % finest!.step)).toBe(0);
    // Between the corners the drawn triangles hardly differ from the heights a visitor walks on.
    let most = 0;
    for (const { line } of streets)
      for (const [x, z] of pointsOn(line, 1)) {
        if (x < -290 || x > 410 || z < -390 || z > 450) continue;
        const [i, j] = [Math.floor(x / 2) * 2, Math.floor(z / 2) * 2];
        const [a, b] = [(x - i) / 2, (z - j) / 2];
        const [p, q, r, s] = [
          ground.at(i, j),
          ground.at(i + 2, j),
          ground.at(i, j + 2),
          ground.at(i + 2, j + 2),
        ];
        const drawn =
          a + b < 1 ? p + (q - p) * a + (r - p) * b : s + (r - s) * (1 - a) + (q - s) * (1 - b);
        most = Math.max(most, Math.abs(drawn - ground.at(x, z)));
      }
    expect(most).toBeLessThan(0.15);
  });
});
