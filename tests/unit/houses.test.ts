import { describe, expect, it } from "vitest";
import { AIR, packHouses, readHouses, STREET } from "../../ui/src/core/houses.ts";
import {
  areaOf,
  boxOf,
  distance,
  inset,
  inside,
  nearestOn,
  signedArea,
  triangles,
  type Point,
} from "../../ui/src/core/shapes.ts";
import { ground, houses, ksar, open, readPacked, streetMap } from "../support/town.ts";

const middle = (list: number[]) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)]!;

describe("the plan of the ksar", () => {
  it("gives houses of a usual size", () => {
    const areas = houses.map(({ ring }) => areaOf(ring));
    expect(houses.length).toBeGreaterThan(1500);
    expect(middle(areas)).toBeGreaterThan(60);
    expect(middle(areas)).toBeLessThan(90);
    expect(Math.min(...areas)).toBeGreaterThan(15);
  });

  it("leaves streets, open land and other houses free", () => {
    const boxes = houses.map(({ ring }) => boxOf(ring));
    const wrong: string[] = [];
    const step = 1.6;
    houses.forEach(({ ring }, i) => {
      const places: Point[] = [];
      const own = boxes[i]!;
      for (let x = own.x0; x < own.x1; x += step)
        for (let z = own.z0; z < own.z1; z += step) {
          const p: Point = [x, z];
          const far = () =>
            Math.min(...ring.map((a, k) => nearestOn(p, a, ring[(k + 1) % ring.length]!).far));
          if (inside(p, ring) && far() > 0.25) places.push(p);
        }
      for (const p of places) {
        // Streets are stored in steps of 10 cm, and cut off square at their ends.
        if (streetMap.clear(p, 8) < -0.35) wrong.push(`${i} stands on a street`);
        for (const { id, shapes } of open)
          for (const [outer, ...holes] of shapes as Point[][][])
            if (inside(p, outer!) && !holes.some((hole) => inside(p, hole)))
              wrong.push(`${i} stands on ${id}`);
        const [x, z] = p;
        boxes.forEach((box, k) => {
          if (k === i || x < box.x0 || x > box.x1 || z < box.z0 || z > box.z1) return;
          if (inside(p, houses[k]!.ring)) wrong.push(`${i} stands on house ${k}`);
        });
      }
    });
    expect(wrong).toEqual([]);
  });

  it("gives every house a street or a passage", () => {
    const shut = houses.filter(({ ring, beside }) => {
      const front = ring.reduce(
        (sum, a, k) => sum + (beside[k] === STREET ? distance(a, ring[(k + 1) % ring.length]!) : 0),
        0,
      );
      return front < 0.8;
    });
    expect(shut).toEqual([]);
  });

  it("names the neighbour of every wall on both sides", () => {
    houses.forEach(({ ring, beside }, i) =>
      beside.forEach((k, side) => {
        if (k < 0) return expect([AIR, STREET]).toContain(k);
        const other = houses[k]!;
        const [a, b] = [ring[side]!, ring[(side + 1) % ring.length]!];
        const back = other.ring.findIndex(
          (p, n) =>
            distance(p, b) < 0.001 && distance(other.ring[(n + 1) % other.ring.length]!, a) < 0.001,
        );
        expect(back, `${i} and ${k}`).toBeGreaterThanOrEqual(0);
        expect(other.beside[back]).toBe(i);
      }),
    );
  });

  it("covers most of the ground inside the ring road", () => {
    // Places all over the ksar that are no street, no open land and no landmark lie in a house.
    let [free, built] = [0, 0];
    const box = boxOf(ksar);
    const boxes = houses.map(({ ring }) => boxOf(ring));
    for (let x = box.x0; x < box.x1; x += 5)
      for (let z = box.z0; z < box.z1; z += 5) {
        const p: Point = [x, z];
        if (!inside(p, ksar) || streetMap.clear(p, 12) < 0.3) continue;
        if (open.some(({ shapes }) => shapes.some(([outer]) => inside(p, outer as Point[]))))
          continue;
        free++;
        if (
          houses.some(({ ring }, i) => {
            const { x0, x1, z0, z1 } = boxes[i]!;
            return x >= x0 && x <= x1 && z >= z0 && z <= z1 && inside(p, ring);
          })
        )
          built++;
      }
    // About a tenth belongs to the landmarks.
    expect(built / free).toBeGreaterThan(0.84);
  });

  it("puts houses on the ground, with one to four levels", () => {
    for (const { ring, foot, floor, roof, top, levels } of houses) {
      expect(foot).toBeLessThan(floor);
      for (const [x, z] of ring) expect(ground.at(x, z)).toBeGreaterThan(foot);
      expect(roof - floor).toBeGreaterThan(2.4 * levels);
      expect(roof - floor).toBeLessThan(4.2 * levels);
      expect(top - roof).toBeGreaterThan(0.8);
      expect(top - roof).toBeLessThan(1.6);
    }
    const share = (levels: number) =>
      houses.filter((house) => house.levels === levels).length / houses.length;
    expect(share(2)).toBeGreaterThan(0.5);
    expect(share(4)).toBeLessThan(0.01);
  });

  it("is stored without loss", () => {
    const again = packHouses(readHouses(readPacked("buildings.bin")));
    expect(Buffer.from(again).equals(readPacked("buildings.bin"))).toBe(true);
  });
});

describe("shapes", () => {
  const corner: Point[] = [
    [0, 0],
    [10, 0],
    [10, 4],
    [4, 4],
    [4, 9],
    [0, 9],
  ];

  it("are cut into triangles that cover them once", () => {
    for (const ring of [corner, [...corner].reverse()]) {
      const list = triangles(ring);
      let sum = 0;
      for (let i = 0; i < list.length; i += 3)
        sum += signedArea([ring[list[i]!]!, ring[list[i + 1]!]!, ring[list[i + 2]!]!]);
      expect(sum).toBeCloseTo(signedArea(ring), 9);
      expect(list.length).toBe((ring.length - 2) * 3);
    }
  });

  it("get smaller by the same distance everywhere", () => {
    const small = inset(corner, 0.5)!;
    expect(areaOf(small)).toBeCloseTo(9 * 3 + 3 * 5, 6);
    for (const p of small) {
      const far = corner.map((a, i) => nearestOn(p, a, corner[(i + 1) % corner.length]!).far);
      // At a corner that points inwards the distance is that of its diagonal.
      expect(Math.min(...far)).toBeCloseTo(p[0] === 3.5 && p[1] === 3.5 ? Math.SQRT1_2 : 0.5, 6);
    }
    expect(inset(corner, 3)).toBeUndefined();
  });
});
