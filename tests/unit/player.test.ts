import { describe, expect, it } from "vitest";
import { chanceOf } from "../../ui/src/core/chance.ts";
import { distance, inside, pointsOn, type Point } from "../../ui/src/core/shapes.ts";
import { EYE, Paths, RADIUS } from "../../ui/src/core/walk.ts";
import { Walls } from "../../ui/src/core/walls.ts";
import { NO_LOOK } from "../../ui/src/player/follow.ts";
import { SPEED, type Intent, type Motion } from "../../ui/src/player/player.ts";
import { Visit } from "../../ui/src/player/visit.ts";
import { obstaclesOf } from "../../ui/src/world/obstacles.ts";
import { ground, ksar, open, outside, streets, town, islands } from "../support/town.ts";

const { barriers, floors } = obstaclesOf(town, outside, { streets, ring: ksar, islands });
const walls = new Walls(barriers);
const paths = new Paths(ground, walls, floors);
const inKsar = streets.filter(({ line }) => line.every((p) => inside(p, ksar)));

/** An open field without anything in the way: the plain north of the town. */
const FIELD: Point = [-400, -1500];
const AHEAD: Intent = { move: { x: 0, y: 1 }, run: false, faster: false, jump: false };
const STILL: Intent = { ...AHEAD, move: { x: 0, y: 0 } };
const begin = (at: Point = FIELD, turn = 0) => new Visit(paths, { at, turn, eyes: false });
/** Goes on for so many seconds, and says what they did. */
function go(visit: Visit, intent: Intent, seconds: number, each?: () => void) {
  const did = new Set<Motion>();
  for (let i = 0; i < Math.round(seconds * 60); i++) {
    visit.step(1 / 60, i ? { ...intent, jump: false, faster: false } : intent, NO_LOOK, false);
    did.add(visit.player.motion);
    each?.();
  }
  return did;
}

describe("the player", () => {
  it("walks, runs, and gets faster with each press of Shift", () => {
    const visit = begin();
    go(visit, AHEAD, 1);
    expect(visit.player.speed).toBeCloseTo(SPEED.walk, 1);
    for (const speed of [SPEED.run, SPEED.rush, SPEED.flash, SPEED.walk]) {
      go(visit, { ...AHEAD, faster: true }, 2.5);
      expect(visit.player.speed).toBeCloseTo(speed, 0);
    }
    // Held down, they run for as long as it is held.
    go(visit, { ...AHEAD, run: true, faster: true }, 1);
    expect(visit.player.speed).toBeCloseTo(SPEED.run, 1);
    go(visit, AHEAD, 1);
    expect(visit.player.speed).toBeCloseTo(SPEED.walk, 1);
  });

  it("goes where the camera looks", () => {
    for (const [turn, x, z] of [
      [0, 0, -1],
      [Math.PI / 2, 1, 0],
      [Math.PI, 0, 1],
    ] as const) {
      const visit = begin(FIELD, turn);
      go(visit, AHEAD, 2);
      const { at } = visit.player.view();
      const far = distance([at.x, at.z], FIELD);
      expect((at.x - FIELD[0]) / far).toBeCloseTo(x, 1);
      expect((at.z - FIELD[1]) / far).toBeCloseTo(z, 1);
    }
  });

  it("slides to a stop from the second speed", () => {
    const visit = begin();
    go(visit, { ...AHEAD, faster: true }, 0.1);
    go(visit, { ...AHEAD, faster: true }, 2.5);
    expect(visit.player.speed).toBeCloseTo(SPEED.rush, 0);
    const did = go(visit, STILL, 3);
    expect(did).toContain("slide");
    expect(visit.player.motion).toBe("idle");
    expect(visit.player.speed).toBe(0);
  });

  it("jumps up to three times before standing again", () => {
    const visit = begin();
    let high = 0;
    const measure = () => (high = Math.max(high, visit.player.view().at.y - visit.player.foot));
    go(visit, { ...STILL, jump: true }, 1.2, measure);
    expect(high).toBeGreaterThan(1);
    expect(high).toBeLessThan(1.25);
    expect(visit.player.motion).toBe("idle");
    const did = new Set<Motion>();
    for (let i = 0; i < 5; i++)
      for (const one of go(visit, { ...AHEAD, jump: true }, 0.3)) did.add(one);
    expect([...did]).toEqual(expect.arrayContaining(["jump", "leap", "flip"]));
    go(visit, STILL, 4);
    expect(visit.player.grounded).toBe(true);
  });

  it("rests in the end, so nothing has to be drawn", () => {
    const visit = begin();
    go(visit, AHEAD, 1);
    let seconds = 0;
    while (visit.step(1 / 60, STILL, NO_LOOK, false) && seconds < 9) seconds += 1 / 60;
    expect(seconds).toBeLessThan(4);
  });
});

describe("walls", () => {
  /** Jumps again and again at full speed, in all directions. */
  function rage(from: Point, seed: number, seconds: number, each: (visit: Visit) => void) {
    const chance = chanceOf(seed);
    const visit = begin(from, chance() * 6.28);
    for (let i = 0; i < 3; i++) go(visit, { ...AHEAD, faster: true }, 0.05);
    for (let t = 0; t < seconds; t += 0.25) {
      const intent = { ...AHEAD, jump: chance() < 0.8, move: { x: chance() - 0.5, y: 1 } };
      const look = { ...NO_LOOK, turn: chance() < 0.2 ? chance() * 3 : 0, byHand: true };
      visit.step(1 / 60, intent, look, false);
      go(visit, { ...intent, jump: false }, 0.24, () => each(visit));
    }
  }

  it("are in the way however high somebody jumps", () => {
    let highest = 0;
    let inWalls = 0;
    for (const { line } of inKsar.slice(0, 120)) {
      const middle = line[Math.floor(line.length / 2)]!;
      if (!paths.isFree(middle)) continue;
      rage(middle, Math.round(middle[0]), 3, ({ player }) => {
        const { at } = player.view();
        highest = Math.max(highest, at.y - player.foot);
        const body = { radius: RADIUS - 0.03, low: player.foot + 0.3, high: player.foot + 1.8 };
        if (!walls.isFree([at.x, at.z], body)) inWalls++;
        expect(at.y).toBeGreaterThanOrEqual(ground.at(at.x, at.z) - 0.01);
      });
    }
    expect(highest).toBeGreaterThan(3);
    expect(inWalls).toBe(0);
  });

  it("keep everybody out of the cemeteries", () => {
    const graves = open.filter(({ kind }) => kind === "cemetery").flatMap(({ shapes }) => shapes);
    let tries = 0;
    for (const [outer] of graves) {
      const sum = outer!.reduce(([x, z], p) => [x + p[0], z + p[1]] as Point, [0, 0]);
      const to: Point = [sum[0] / outer!.length, sum[1] / outer!.length];
      for (const p of pointsOn([...outer!, outer![0]!], 2.5)) {
        const far = distance(p, to);
        const share = (far + 14) / far;
        const from: Point = [to[0] + (p[0] - to[0]) * share, to[1] + (p[1] - to[1]) * share];
        if (!paths.isFree(from) || inside(from, outer!)) continue;
        tries++;
        // Straight to the middle, from a walk up to a somersault right before the wall.
        const visit = begin(from, Math.atan2(to[0] - from[0], from[1] - to[1]));
        for (let i = 0; i < 6; i++) go(visit, { ...AHEAD, jump: true, faster: i < 2 }, 0.28);
        go(visit, STILL, 1);
        const { at } = visit.player.view();
        const deep = inside([at.x, at.z], outer!)
          ? Math.min(
              ...pointsOn([...outer!, outer![0]!], 0.5).map((q) => distance(q, [at.x, at.z])),
            )
          : 0;
        expect(deep, `over the wall from ${from.map(Math.round).join()}`).toBeLessThan(3);
      }
    }
    expect(tries).toBeGreaterThan(20);
  });

  it("never have the camera behind them", () => {
    let near = 0;
    let count = 0;
    for (const { line } of inKsar.slice(0, 200)) {
      const middle = line[Math.floor(line.length / 2)]!;
      if (!paths.isFree(middle)) continue;
      for (let turn = 0; turn < 6.28; turn += 0.9) {
        const visit = begin(middle, turn);
        go(visit, AHEAD, 0.5, () => {
          const { at } = visit.follow;
          count++;
          if (visit.follow.reach < 0.75) near++;
          const body = { radius: 0.1, low: at.y - 0.1, high: at.y + 0.1, seesPast: true };
          expect(walls.isFree([at.x, at.z], body), `${at.x}, ${at.y}, ${at.z}`).toBe(true);
          expect(at.y).toBeGreaterThan(ground.at(at.x, at.z) + 0.1);
        });
      }
    }
    // So near it would look at the back of a head.
    expect(near / count).toBeLessThan(0.12);
  });

  it("do not move the eyes of somebody who only looks", () => {
    const visit = new Visit(paths, { at: [-60, -75], turn: 1, tilt: 0.1, eyes: true });
    const { at, tilt, wide } = visit.follow;
    expect(at.y).toBeCloseTo(paths.heightAt([-60, -75]) + EYE, 6);
    expect([at.x, at.z, tilt, wide]).toEqual([-60, -75, 0.1, 62]);
    expect(visit.step(1 / 60, STILL, NO_LOOK, false)).toBe(false);
  });
});
