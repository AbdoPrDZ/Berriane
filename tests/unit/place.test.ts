import { expect, it } from "vitest";
import { pack, unpack, fromSteps, toSteps } from "../../ui/src/core/pack.ts";
import { toDegrees, toPlace } from "../../ui/src/core/place.ts";
import {
  areaOf,
  centreOf,
  inside,
  lengthOf,
  meets,
  pointsOn,
  simplifyRing,
  type Point,
} from "../../ui/src/core/shapes.ts";

it("converts a place to metres and back within a centimetre", () => {
  for (const [lat, lon] of [
    [32.83, 3.765],
    [32.8313, 3.7657],
    [32.8, 3.8],
  ] as const) {
    const back = toDegrees(toPlace(lat, lon));
    expect(Math.abs(back.lat - lat) * 111_000).toBeLessThan(0.01);
    expect(Math.abs(back.lon - lon) * 94_000).toBeLessThan(0.01);
  }
  // North of the origin is a negative z, and east a positive x.
  expect(toPlace(32.831, 3.766)).toMatchObject({
    x: expect.closeTo(93.5, 0) as number,
    z: expect.closeTo(-110.9, 0) as number,
  });
});

it("calculates with outlines", () => {
  const square: Point[] = [
    [10, 10],
    [20, 10],
    [20, 15],
    [20, 20],
    [10, 20],
  ];
  expect(areaOf(square)).toBe(100);
  expect(centreOf(square)).toEqual([15, 15]);
  expect(inside([12, 12], square)).toBe(true);
  expect(inside([9, 12], square)).toBe(false);
  expect(simplifyRing(square, 0.1)).toHaveLength(4);
  expect(meets([0, 15], [1, 0], [10, 10], [10, 20])).toBe(10);
  expect(meets([0, 25], [1, 0], [10, 10], [10, 20])).toBeUndefined();
  const line = pointsOn(square, 3);
  expect(lengthOf(line)).toBeCloseTo(lengthOf(square));
});

it("packs numbers and finds them again", () => {
  const rows = Uint16Array.from({ length: 35 }, (_, i) => (i * 7919) % 65536);
  const file = pack(
    { hello: "بريان" },
    { rows: toSteps(rows, 7), small: new Uint8Array([1, 2, 3]) },
  );
  const { about, arrays } = unpack<{ hello: string }>(file);
  expect(about.hello).toBe("بريان");
  expect(fromSteps(arrays.rows as Uint16Array, 7)).toEqual(rows);
  expect([...arrays.small!]).toEqual([1, 2, 3]);
});
