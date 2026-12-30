import { describe, expect, it } from "vitest";
import { chanceOf } from "../../ui/src/core/chance.ts";
import { distance, inside, pointsOn, type Point } from "../../ui/src/core/shapes.ts";
import { EYE, Paths, RADIUS } from "../../ui/src/core/walk.ts";
import { Walls } from "../../ui/src/core/walls.ts";
import { NO_LOOK } from "../../ui/src/player/follow.ts";
import { BOUNDS, FLIES, HOVER, type Intent, type Motion } from "../../ui/src/player/player.ts";
import { Visit } from "../../ui/src/player/visit.ts";
import { obstaclesOf } from "../../ui/src/world/obstacles.ts";
import { ground, ksar, open, outside, streets, town, islands } from "../support/town.ts";

const { barriers, floors } = obstaclesOf(town, outside, { streets, ring: ksar, islands });
const walls = new Walls(barriers);
const paths = new Paths(ground, walls, floors);
const inKsar = streets.filter(({ line }) => line.every((p) => inside(p, ksar)));

/** An open field without anything in the way: the plain north of the town. */
const FIELD: Point = [-400, -1500];
const AHEAD: Intent = { move: { x: 0, y: 1 }, rise: 0, run: false, faster: false };
const STILL: Intent = { ...AHEAD, move: { x: 0, y: 0 } };
const begin = (at: Point = FIELD, turn = 0) => new Visit(paths, { at, turn, eyes: false });
/** Goes on for so many seconds, and says what they did. */
function go(visit: Visit, intent: Intent, seconds: number, each?: () => void) {
  const did = new Set<Motion>();
  for (let i = 0; i < Math.round(seconds * 60); i++) {
    visit.step(1 / 60, i ? { ...intent, faster: false } : intent, NO_LOOK, false);
    did.add(visit.player.motion);
    each?.();
  }
  return did;
}

const over = ({ player }: Visit) => player.view().at.y - player.foot;

describe("the drone", () => {
  it("flies, and gets faster with each press of Shift", () => {
    const visit = begin();
    go(visit, AHEAD, 3);
    const [usual, fast, turbo] = FLIES.ahead;
    expect(visit.player.speed).toBeCloseTo(usual, 1);
    for (const speed of [fast, turbo, usual]) {
      go(visit, { ...AHEAD, faster: true }, 4);
      expect(visit.player.speed).toBeCloseTo(speed, 1);
    }
    // Held down, it is fast for as long as it is held.
    go(visit, { ...AHEAD, run: true, faster: true }, 3);
    expect(visit.player.speed).toBeCloseTo(fast, 0);
    go(visit, AHEAD, 3);
    expect(visit.player.speed).toBeCloseTo(usual, 0);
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

  it("leans into its way, glides on, and then hangs still and level", () => {
    const visit = begin();
    go(visit, AHEAD, 0.3);
    expect(visit.player.view().pitch).toBeLessThan(-0.15);
    go(visit, AHEAD, 2);
    const { at: from } = visit.player.view();
    // It brakes with its nose up.
    go(visit, STILL, 0.4);
    expect(visit.player.view().pitch).toBeGreaterThan(0.02);
    expect(visit.player.speed).toBeGreaterThan(2);
    go(visit, STILL, 4);
    const { at, pitch, roll } = visit.player.view();
    expect(distance([at.x, at.z], [from.x, from.z])).toBeGreaterThan(3);
    expect([visit.player.speed, Math.abs(pitch), Math.abs(roll)]).toEqual([0, 0, 0]);
    expect(visit.player.motion).toBe("hover");
    go(visit, { ...STILL, move: { x: 1, y: 0 } }, 0.3);
    expect(visit.player.view().roll).toBeLessThan(-0.1);
  });

  it("goes up and down, stays where it is left, and has a highest and a lowest place", () => {
    const visit = begin();
    expect(over(visit)).toBeCloseTo(HOVER, 5);
    go(visit, { ...STILL, rise: 1 }, 1);
    go(visit, STILL, 1.5);
    const high = over(visit);
    expect(high).toBeGreaterThan(HOVER + 4);
    go(visit, STILL, 2);
    expect(over(visit)).toBeCloseTo(high, 1);
    go(visit, { ...STILL, rise: 1 }, 14);
    expect(over(visit)).toBeCloseTo(BOUNDS.high, 1);
    go(visit, { ...STILL, rise: -1 }, 16);
    expect(over(visit)).toBeCloseTo(BOUNDS.low, 2);
  });

  it("keeps its height over a street that goes up and down", () => {
    let climbed = 0;
    for (const { line } of inKsar.slice(0, 80)) {
      const [from, to] = [line[0]!, line.at(-1)!];
      if (!paths.isFree(from)) continue;
      const visit = begin(from, Math.atan2(to[0] - from[0], from[1] - to[1]));
      const { foot } = visit.player;
      go(visit, AHEAD, 2.5, () => {
        expect(over(visit)).toBeGreaterThan(BOUNDS.low - 0.001);
        expect(over(visit)).toBeLessThan(HOVER + 1.5);
      });
      climbed = Math.max(climbed, Math.abs(visit.player.foot - foot));
    }
    expect(climbed).toBeGreaterThan(1.5);
  });

  it("rests in the end, so nothing has to be drawn", () => {
    const visit = begin();
    go(visit, AHEAD, 1);
    let seconds = 0;
    while (visit.step(1 / 60, STILL, NO_LOOK, false) && seconds < 9) seconds += 1 / 60;
    expect(seconds).toBeLessThan(5);
  });
});

describe("walls", () => {
  /** Flies wildly at full speed, up and down and in all directions. */
  function rage(from: Point, seed: number, seconds: number, each: (visit: Visit) => void) {
    const chance = chanceOf(seed);
    const visit = begin(from, chance() * 6.28);
    for (let i = 0; i < 2; i++) go(visit, { ...AHEAD, faster: true }, 0.05);
    for (let t = 0; t < seconds; t += 0.25) {
      const rise = Math.floor(chance() * 3) - 1;
      const intent = { ...AHEAD, rise, move: { x: chance() - 0.5, y: 1 } };
      const look = { ...NO_LOOK, turn: chance() < 0.2 ? chance() * 3 : 0, byHand: true };
      visit.step(1 / 60, intent, look, false);
      go(visit, intent, 0.24, () => each(visit));
    }
  }

  it("and roofs stop it, from the side and from above", () => {
    let highest = 0;
    let inWalls = 0;
    for (const { line } of inKsar.slice(0, 120)) {
      const middle = line[Math.floor(line.length / 2)]!;
      if (!paths.isFree(middle)) continue;
      rage(middle, Math.round(middle[0]), 3, (visit) => {
        const { at } = visit.player.view();
        highest = Math.max(highest, over(visit));
        const body = { radius: RADIUS - 0.03, low: at.y - 0.25, high: at.y + 0.2 };
        if (!walls.isFree([at.x, at.z], body)) inWalls++;
        expect(at.y).toBeGreaterThanOrEqual(ground.at(at.x, at.z) + BOUNDS.low - 0.01);
      });
    }
    expect(highest).toBeGreaterThan(8);
    expect(inWalls).toBe(0);
  });

  it("send it back a little", () => {
    const { line } = inKsar.find(({ line: one }) => paths.isFree(one[0]!))!;
    let back = 0;
    for (let turn = 0; turn < 6.28; turn += 0.4) {
      const visit = begin(line[0], turn);
      const ahead = [Math.sin(turn), -Math.cos(turn)] as const;
      let last = visit.player.view().at;
      go(visit, AHEAD, 3, () => {
        const { at } = visit.player.view();
        back = Math.max(back, -((at.x - last.x) * ahead[0] + (at.z - last.z) * ahead[1]) * 60);
        last = at;
      });
    }
    expect(back).toBeGreaterThan(0.5);
  });

  it("let nobody fly low over the graves, or come down among them", () => {
    const graves = open.filter(({ kind }) => kind === "cemetery").flatMap(({ shapes }) => shapes);
    let tries = 0;
    let crossed = 0;
    for (const [outer] of graves) {
      const sum = outer!.reduce(([x, z], p) => [x + p[0], z + p[1]] as Point, [0, 0]);
      const to: Point = [sum[0] / outer!.length, sum[1] / outer!.length];
      const edge = [...outer!, outer![0]!];
      for (const p of pointsOn(edge, 5)) {
        const far = distance(p, to);
        const share = (far + 14) / far;
        const from: Point = [to[0] + (p[0] - to[0]) * share, to[1] + (p[1] - to[1]) * share];
        if (!paths.isFree(from) || inside(from, outer!)) continue;
        tries++;
        const visit = begin(from, Math.atan2(to[0] - from[0], from[1] - to[1]));
        const watch = () => {
          const { at } = visit.player.view();
          const q: Point = [at.x, at.z];
          if (!inside(q, outer!) || pointsOn(edge, 0.5).some((one) => distance(one, q) < 2)) return;
          crossed++;
          expect(over(visit), `from ${from.map(Math.round).join()}`).toBeGreaterThan(4);
        };
        // Straight at it, over the wall, and down again.
        go(visit, AHEAD, 0.6, watch);
        go(visit, { ...AHEAD, rise: tries % 2 }, 2.5, watch);
        go(visit, { ...STILL, rise: -1 }, 2.5, watch);
      }
    }
    expect(tries).toBeGreaterThan(10);
    expect(crossed).toBeGreaterThan(100);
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
    // So near the drone would hide the picture.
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
