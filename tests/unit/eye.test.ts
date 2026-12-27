import { beforeAll, describe, expect, it } from "vitest";
import { fromHalf, toHalf } from "../../ui/src/core/half.ts";
import { sunOf, towards } from "../../ui/src/core/sun.ts";
import { adapted, brightness, type Pictures } from "../../ui/src/lighting/eye.ts";
import { ZONES, type Zone } from "../../ui/src/lighting/frames.ts";
import { light, prepare } from "../../ui/src/lighting/zones.ts";
import { ground, town, outside } from "../support/town.ts";

describe("numbers in 16 bits", () => {
  it("can be read again", () => {
    for (const value of [0, 1, -1, 45.29, -1000, 0.001])
      expect(Math.abs(fromHalf(toHalf(value)) - value)).toBeLessThanOrEqual(Math.abs(value) / 1000);
  });
});

describe("the eye", () => {
  const { nx, nz } = ZONES.ksar;
  const pictures = {
    shade: new Uint16Array(nx * nz * 6),
    around: new Uint8Array(nx * nz * 3),
  } satisfies Pictures;
  beforeAll(() => {
    (Object.keys(ZONES) as Zone[]).forEach((zone, i) => {
      // The other two are not looked at here.
      if (zone !== "ksar") return;
      const { shade, around } = light(prepare(zone, town, outside), towards(sunOf("golden")));
      pictures.shade.set(shade, shade.length * i);
      pictures.around.set(around, around.length * i);
    });
  });
  const at = (x: number, z: number, above: number, way: [number, number]) =>
    brightness([x, ground.at(x, z) + above, z], way, pictures);

  it("gets used to a narrow alley, not to a view from above", () => {
    const alley = at(183.2, 34.4, 1.7, [-0.94, 0.34]);
    expect(alley).toBeLessThan(0.3);
    expect(adapted(alley)).toBeGreaterThan(1.4);
    expect(at(183.2, 34.4, 60, [-0.94, 0.34])).toBeCloseTo(1, 5);
    expect(adapted(1)).toBe(1);
  });

  it("sees the open as it is where nothing is known", () => {
    expect(brightness([9000, 600, 9000], [1, 0], pictures)).toBe(1);
  });
});
