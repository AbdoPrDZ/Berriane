import { describe, expect, it } from "vitest";
import { readAddress } from "../../ui/src/camera/address.ts";
import { NOTHING, wishOf } from "../../ui/src/camera/keys.ts";
import { Mover, type Mode } from "../../ui/src/camera/move.ts";
import { START } from "../../ui/src/camera/orbit.ts";
import { EYE, Paths } from "../../ui/src/core/walk.ts";
import { Walls } from "../../ui/src/core/walls.ts";
import { HOVER } from "../../ui/src/player/player.ts";
import { obstaclesOf } from "../../ui/src/world/obstacles.ts";
import { ground, ksar, streetMap, streets, town, outside, islands } from "../support/town.ts";

const { barriers, floors } = obstaclesOf(town, outside, { streets, ring: ksar, islands });
const walls = new Walls(barriers);
const paths = new Paths(ground, walls, floors);

const visitor = () => {
  const mover = new Mover(ground);
  mover.know(paths, streetMap);
  return mover;
};
/** Lets time go by until nothing moves any more. */
const settle = (mover: Mover, wish = NOTHING, seconds = 12) => {
  for (let i = 0; i < seconds * 30; i++) if (!mover.step(1 / 30, wish)) return i / 30;
  return seconds;
};
const keys = (mode: Mode, ...codes: string[]) => wishOf(new Set(codes), mode);

describe("the ways of moving", () => {
  it("go from each one to each other one, and stand still in the end", () => {
    const mover = visitor();
    for (const mode of ["fly", "overview", "fly", "overview"] as Mode[]) {
      expect(mover.enter(mode), mode).toBe(true);
      expect(settle(mover), mode).toBeLessThan(6);
      expect(mover.mode).toBe(mode);
    }
  });

  it("change smoothly, and never lead through the ground", () => {
    const mover = visitor();
    settle(mover);
    for (const mode of ["fly", "overview", "fly", "overview"] as Mode[]) {
      mover.enter(mode);
      let [x, y, z] = mover.pose.eye;
      for (let i = 0; i < 150; i++) {
        mover.step(1 / 60, NOTHING);
        const { eye } = mover.pose;
        expect(Math.hypot(eye[0] - x, eye[1] - y, eye[2] - z)).toBeLessThan(35);
        expect(eye[1]).toBeGreaterThan(ground.at(eye[0], eye[2]) + 0.8);
        [x, y, z] = eye;
      }
    }
  });

  it("change at once for visitors who want less movement", () => {
    const mover = visitor();
    mover.atOnce = true;
    mover.see(true);
    mover.enter("fly");
    mover.step(1 / 60, NOTHING);
    const [x, y, z] = mover.pose.eye;
    expect(y).toBeCloseTo(paths.heightAt([x, z]) + EYE, 1);
  });

  it("put the drone over a free street, wherever the visitor looks", () => {
    const mover = visitor();
    for (let x = -300; x <= 400; x += 70)
      for (let z = -400; z <= 400; z += 80) {
        mover.show({ ...START, x, z });
        settle(mover);
        if (!mover.enter("fly")) continue;
        settle(mover);
        const { at } = mover.drone!.player.view();
        expect(paths.isFree([at.x, at.z]), `${at.x}, ${at.z}`).toBe(true);
        expect(at.y).toBeCloseTo(paths.heightAt([at.x, at.z]) + HOVER, 0);
        expect(Math.hypot(at.x - x, at.z - z)).toBeLessThan(260);
        // From behind the camera sees the drone, and otherwise it is where that has its own camera.
        const [ex, ey, ez] = mover.pose.eye;
        expect(Math.hypot(ex - at.x, ez - at.z)).toBeLessThan(5);
        expect(ey).toBeGreaterThan(at.y - 0.3);
        mover.see(true);
        settle(mover);
        const eye = mover.pose.eye;
        [at.x, at.y + EYE - HOVER, at.z].forEach((v, i) => expect(eye[i]).toBeCloseTo(v, 1));
        mover.see(false);
      }
  });

  it("turn the view to the side of the hand, in every one of them", () => {
    for (const mode of ["overview", "fly"] as Mode[]) {
      const mover = visitor();
      mover.atOnce = true;
      mover.enter(mode);
      settle(mover);
      const { turn, tilt } = mover.pose;
      if (mode === "overview") mover.drag(60, 30);
      else mover.look(0.2, 0.1);
      settle(mover);
      expect(mover.pose.turn, `${mode} to the right`).toBeGreaterThan(turn + 0.1);
      expect(mover.pose.tilt, `${mode} down`).toBeGreaterThan(tilt + 0.05);
      const before = mover.pose.turn;
      for (let i = 0; i < 20; i++) mover.step(1 / 30, keys(mode, "KeyL"));
      expect(mover.pose.turn, `${mode} with a key`).toBeGreaterThan(before + 0.1);
    }
  });

  it("always lead back to the overview", () => {
    const mover = visitor();
    for (const mode of ["fly"] as Mode[])
      for (let seconds = 0; seconds < 4; seconds += 0.4) {
        // Also in the middle of a change, and while keys are pressed.
        mover.enter(mode);
        for (let i = 0; i < seconds * 30; i++)
          mover.step(1 / 30, keys(mode, "KeyW", "ShiftLeft", "KeyA"));
        mover.enter("overview");
        settle(mover);
        const { eye } = mover.pose;
        expect(mover.mode).toBe("overview");
        expect(eye[1] - ground.at(eye[0], eye[2])).toBeGreaterThan(80);
      }
    // The second time leads to the first view.
    mover.enter("overview");
    settle(mover);
    const first = new Mover(ground).pose;
    mover.pose.eye.forEach((v, i) => expect(v).toBeCloseTo(first.eye[i]!, 0));
  });

  it("fly through no wall and no roof, also at full speed", () => {
    const mover = visitor();
    for (let turn = 0; turn < 360; turn += 24) {
      mover.open(readAddress(`#eye=60,580,-60,${turn},55,50`)!);
      mover.enter("fly");
      for (let i = 0; i < 240; i++) {
        mover.step(1 / 20, keys("fly", "KeyW", "ShiftLeft"));
        const [x, y, z] = mover.pose.eye;
        expect(y).toBeGreaterThan(Math.max(ground.at(x, z), walls.over([x, z])) + 0.3);
      }
    }
  });

  it("read a place to fly from in the address, also in an old one", () => {
    expect(readAddress("#walk=-60,-75,100,5")).toEqual(readAddress("#fly=-60,-75,100,5"));
    const mover = visitor();
    mover.open(readAddress("#fly=-60,-75,100,5")!);
    const { eye, turn, tilt } = mover.pose;
    expect(mover.mode).toBe("fly");
    expect(eye[0]).toBeCloseTo(-60);
    expect(eye[2]).toBeCloseTo(-75);
    expect(turn).toBeCloseTo((100 * Math.PI) / 180);
    expect(tilt).toBeCloseTo((5 * Math.PI) / 180);
  });

  it("wait with flying until the walls are known", () => {
    const mover = new Mover(ground);
    expect(mover.enter("fly")).toBe(false);
    expect(mover.mode).toBe("overview");
  });
});
