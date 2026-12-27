import { describe, expect, it } from "vitest";
import { skyOf } from "../../ui/src/core/sky.ts";
import { PRESETS, sunAt, sunOf, towards } from "../../ui/src/core/sun.ts";

describe("the sun", () => {
  // From https://www.timeanddate.com/sun/algeria/ghardaia?month=5, read on 2026-12-24. The page gives whole minutes and
  // whole degrees. Rise and set mean the upper edge of the sun, seen through the air: its middle is 0.27 degrees lower.
  const GHARDAIA = { lat: 32.49, lon: 3.67 };
  it.each([
    { name: "rise", hour: 5 + 56 / 60, height: -0.27, azimuth: 71 },
    { name: "noon", hour: 12 + 42 / 60, height: 73.3, azimuth: 180 },
    { name: "set", hour: 19 + 27 / 60, height: -0.27, azimuth: 289 },
  ])("stands where a published table has it at $name", ({ hour, height, azimuth }) => {
    const sun = sunAt(2026, 5, 3, hour, GHARDAIA);
    expect(Math.abs(sun.height - height)).toBeLessThan(0.5);
    expect(Math.abs(sun.azimuth - azimuth)).toBeLessThan(0.5);
  });

  it("has the right height in each light", () => {
    expect(sunOf("golden").height).toBeCloseTo(10, 1);
    // High, but low enough to light the walls.
    expect(sunOf("midday").height).toBeCloseTo(44.5, 0);
    expect(Math.abs(sunOf("sunset").height)).toBeLessThan(2);
    expect(sunOf("blue").height).toBeCloseTo(-5, 1);
  });
});

it("makes a sky with sensible light for each preset", () => {
  for (const preset of PRESETS) {
    const { picture, sun, level, back, round } = skyOf(towards(sunOf(preset)));
    for (const value of [...picture, ...sun, ...level, ...back, ...round])
      expect(Number.isFinite(value)).toBe(true);
    expect(Math.min(...level)).toBeGreaterThan(0);
    // The evening sun is warm. After it has set, nothing comes from it directly.
    if (preset === "blue") expect(Math.max(...sun)).toBeLessThan(0.01);
    else expect(sun[0]).toBeGreaterThan(sun[2]);
  }
  const noon = skyOf(towards(sunOf("midday")));
  const top = noon.picture.length - 4;
  expect(noon.picture[top + 2]).toBeGreaterThan(noon.picture[top]! * 1.5);
});
