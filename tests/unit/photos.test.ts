import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  fitCamera,
  leftOut,
  missOf,
  project,
  wayTo,
  type Eye,
  type Hints,
  type Known,
} from "../../ui/src/core/camera-fit.ts";
import { chanceOf } from "../../ui/src/core/chance.ts";
import { fitPhoto, measure } from "../../ui/src/core/photo-fit.ts";
import { photoRecords } from "../../ui/src/data/schemas.ts";
import { ground, root } from "../support/town.ts";

const real: Eye = { x: 420, y: 560, z: 180, turn: -1.1, tilt: 0.06, lean: 0.01, lens: 1.4 };
const starts = [-1, 0, 1].flatMap((a) =>
  [-1, 0, 1].map((b) => ({ x: 400 + a * 200, z: 150 + b * 200, y: 565 })),
);
const hints: Hints = { lean: [0, 0.03], lens: [2, 2] };

/** Places all over the town, as this camera sees them. */
function invented(error: number): Known[] {
  const chance = chanceOf(5);
  const known: Known[] = [];
  while (known.length < 12) {
    const at = [chance() * 400 - 200, 530 + chance() * 35, chance() * 500 - 300] as const;
    const seen = project(real, at);
    if (!seen || Math.abs(seen[0]) > 0.5 || Math.abs(seen[1]) > 0.38) continue;
    const off = () => (chance() - 0.5) * 2 * error;
    known.push({ at, seen: [seen[0] + off(), seen[1] + off()] });
  }
  return known;
}

describe("the camera of a photograph", () => {
  it("is found again from exact marks", () => {
    const { eye, miss } = fitCamera(invented(0), starts, hints);
    expect(miss).toBeLessThan(1e-4);
    expect(Math.hypot(eye.x - real.x, eye.y - real.y, eye.z - real.z)).toBeLessThan(0.5);
    expect(eye.turn).toBeCloseTo(real.turn, 3);
    expect(eye.lens).toBeCloseTo(real.lens, 2);
  });

  it("is found nearly right from marks with small errors", () => {
    const { eye, miss } = fitCamera(invented(0.003), starts, hints);
    expect(miss).toBeLessThan(0.004);
    expect(Math.hypot(eye.x - real.x, eye.z - real.z)).toBeLessThan(12);
  });

  it("shows a mark that was left out where the others put it", () => {
    const known = invented(0.001);
    const fit = fitCamera(known, starts, hints);
    for (const miss of leftOut(known, fit, hints)) expect(miss).toBeLessThan(0.005);
    // A mark on the wrong thing is found out.
    const wrong = known.map((one, i) =>
      i === 4 ? { ...one, seen: [one.seen[0]! + 0.08, one.seen[1]] as const } : one,
    );
    const misses = leftOut(wrong, fitCamera(wrong, starts, hints), hints) as number[];
    expect(misses.indexOf(Math.max(...misses))).toBe(4);
    expect(misses[4]).toBeGreaterThan(0.06);
  });

  it("measures heights and widths that are known", () => {
    const [x, z] = [-20, -60];
    const row = (y: number, wide: number) => {
      const [dx, dz] = [x - real.x, z - real.z];
      const far = Math.hypot(dx, dz);
      const [a, b] = [-1, 1].map((side) =>
        project(real, [x - (side * wide * dz) / far / 2, y, z + (side * wide * dx) / far / 2])!,
      );
      return [500 + a![0] * 1000, 500 + b![0] * 1000, 400 + ((a![1] + b![1]) / 2) * 1000];
    };
    const straight = { ...real, lean: 0 };
    const [low, high] = measure({ size: [1000, 800] }, real, [x, z], [row(545, 4), row(564, 1.5)]);
    expect(low!.height).toBeCloseTo(545, 0);
    expect(low!.width).toBeCloseTo(4, 1);
    expect(high!.height).toBeCloseTo(564, 0);
    expect(high!.width).toBeCloseTo(1.5, 1);
    expect(missOf(straight, { at: [x, 550, z], seen: project(straight, [x, 550, z])! })).toBe(0);
    const [wx, , wz] = wayTo(real, 0, 0);
    expect(Math.atan2(wx, -wz)).toBeCloseTo(real.turn, 6);
  });
});

describe("the photographs of the project", () => {
  const { limit, photos } = photoRecords.parse(
    JSON.parse(readFileSync(join(root, "data/photos.json"), "utf8")),
  );
  const heights = (x: number, z: number) => ground.at(x, z);

  it("keep the limit when they are used for measuring", () => {
    const used = photos.filter(({ use }) => use === "measure");
    expect(used.length).toBeGreaterThan(0);
    for (const photo of used) expect(fitPhoto(photo, heights).miss).toBeLessThan(limit);
  });

  it("say that the panorama of 2018 shows Kaf Hamouda, not the old minaret", () => {
    const panorama = photos.find(({ id }) => id === "panorama-2018")!;
    const tower = ({ eye }: { eye: Eye }, at: [number, number]) => {
      const rows = panorama.sizes![0]!.rows;
      return measure(panorama, eye, at, rows)[0]!.height - ground.at(...at);
    };
    const fit = fitPhoto(panorama, heights);
    expect(tower(fit, [-643, 250])).toBeGreaterThan(25);
    expect(tower(fit, [-643, 250])).toBeLessThan(40);
    expect(project(fit.eye, [69, 555, -135.5])![0]).toBeGreaterThan(0.5);
    // The old minaret fits worse, but not badly enough to decide. Its height decides: it would have to be more than 60 m.
    const marks = panorama.marks!.map((one) =>
      one.thing === "kaf-hamouda-minaret" ? { ...one, at: [69, -135.5] } : one,
    );
    const other = fitPhoto({ ...panorama, marks }, heights);
    expect(other.miss).toBeGreaterThan(fit.miss);
    expect(tower(other, [69, -135.5])).toBeGreaterThan(60);
  });
});
