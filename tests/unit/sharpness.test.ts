import { expect, test } from "vitest";
import { createSharpness, usualTime } from "../../ui/src/world/sharpness.ts";

/** A computer that needs `fixed` milliseconds for every picture and `points` more for all points. */
const settle = (fixed: number, points: number, screen: number, sharpness = createSharpness()) => {
  const seen: number[] = [];
  for (let i = 0; i < 200; i++) {
    const work = fixed + points * sharpness.share ** 2;
    // A screen shows a picture at its next moment.
    const time = screen ? Math.ceil(work / screen - 1e-6) * screen : work;
    seen.push(sharpness.next(time));
  }
  return { share: sharpness.share, seen, sharpness };
};
const SCREEN = 16.67;

test("a fast computer always draws every point", () => {
  expect(settle(3, 6, SCREEN).share).toBe(1);
  expect(settle(3, 6, 0).share).toBe(1);
});

test("a slow computer draws just as many points as it can", () => {
  for (const screen of [0, SCREEN]) {
    const { seen } = settle(5, 14, screen);
    const last = seen.slice(-100);
    const usual = [...last].sort((a, b) => a - b)[50]!;
    expect(5 + 14 * usual ** 2).toBeLessThan(16.71);
    expect(usual).toBeGreaterThan(0.85);
    // It settles. A little more is tried now and then only.
    expect(last.filter((share) => share > usual + 0.001).length).toBeLessThan(5);
  }
});

test("a very slow computer keeps at least half of the points along each side", () => {
  expect(Math.min(...settle(40, 60, 0).seen)).toBe(0.55);
  expect(settle(40, 60, 0).share).toBe(0.55);
});

test("one slow moment does not leave the picture coarse, also when the screen hides the spare time", () => {
  const { sharpness } = settle(3, 6, SCREEN);
  for (let i = 0; i < 6; i++) sharpness.next(33.3);
  expect(sharpness.share).toBeLessThan(0.7);
  const { seen } = settle(3, 6, SCREEN, sharpness);
  // Twenty pictures each, so this is within six seconds.
  expect(seen.findIndex((share) => share === 1)).toBeLessThan(18);
});

test("it begins with what one picture cost", () => {
  const sharpness = createSharpness();
  sharpness.begin(19);
  expect(sharpness.share).toBeCloseTo(0.918, 2);
  sharpness.begin(5);
  expect(sharpness.share).toBe(1);
});

test("one long pause between the pictures says nothing about the pace", () => {
  expect(usualTime([...Array.from({ length: 19 }, () => 10), 200])).toBe(10);
  // A screen that has to leave out every third picture does.
  expect(usualTime(Array.from({ length: 21 }, (_, i) => (i % 3 ? 16.7 : 33.3)))).toBeGreaterThan(
    19,
  );
});
