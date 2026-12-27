// The three ways to move, and the changes between them. It knows nothing of the page, so the tests can play a visitor.

import type { Ground } from "../core/ground.ts";
import type { Point } from "../core/shapes.ts";
import { clamp, turnOf } from "../core/space.ts";
import type { StreetMap } from "../core/streets.ts";
import type { Paths } from "../core/walk.ts";
import { Visit } from "../player/visit.ts";
import type { Asked } from "./address.ts";
import { flightRests, flown, poseOfFlight, startFlight, STEEPEST, type Flying } from "./fly.ts";
import { glided, isNear, kept, shifted, START, turned, WIDE, zoomed, type Orbit } from "./orbit.ts";
import type { Flight } from "./opening.ts";
import { heightOver, mixed, poseOf, RAD, timeBetween, type Pose, type Wish } from "./pose.ts";
import { startOf } from "./walk.ts";

export type Mode = "overview" | "walk" | "fly";

/** Radians a second that the keys turn the view of somebody who walks. */
const TURNS = { side: 2, down: 1.2 };

export class Mover {
  mode: Mode = "overview";
  /** Changes between two views happen at once, and the view never moves by itself. */
  atOnce = false;
  /** The mouse turns the view all the time, without a button. */
  byHand = false;
  /** Somebody who walks sees through their own eyes, and not themselves from behind. */
  ownEyes = false;
  private readonly ground: Ground;
  private paths: Paths | undefined;
  private streets: StreetMap | undefined;
  private goal: Orbit = START;
  private orbit: Orbit = START;
  private visit: Visit | undefined;
  /** How far the view was turned since the last picture, in radians to the right and down, and steps of the wheel. */
  private looked = { turn: 0, tilt: 0, zoom: 0 };
  private flying: Flying | undefined;
  /** A fixed view, for example of a photograph. Any movement ends it. */
  private fixed: Pose | undefined;
  private change: { from: Pose; gone: number; long: number; over: number } | undefined;
  /** The opening flight, while it is on. */
  private flight: Flight | undefined;
  private last: Pose;

  constructor(ground: Ground) {
    this.ground = ground;
    this.last = this.view();
  }

  /** Walking and flying need to know what stands in the way. Until then there is only the overview. */
  know(paths: Paths, streets: StreetMap) {
    this.paths = paths;
    this.streets = streets;
  }

  get canWalk() {
    return this.paths !== undefined;
  }

  get pose(): Pose {
    return this.last;
  }

  /** Seconds of the opening flight that have gone by, while it is on. */
  get opening(): number | undefined {
    return this.flight?.gone;
  }

  /** The one who walks, or nobody. */
  get walker(): Visit | undefined {
    return this.mode === "walk" ? this.visit : undefined;
  }

  /** What a map should show: where the visitor is, or the place they look at from outside, and how much around it. */
  get middle(): { x: number; z: number; span: number } {
    const { mode, orbit, last, visit } = this;
    if (mode === "overview" && !this.fixed && !this.flight)
      return { x: orbit.x, z: orbit.z, span: clamp(orbit.far * 2.3, 420, 3800) };
    if (mode === "walk" && visit) {
      const { x, z } = visit.player.view().at;
      return { x, z, span: 420 };
    }
    const [x, y, z] = last.eye;
    return { x, z, span: clamp((y - this.ground.at(x, z)) * 9, 420, 2600) };
  }

  /** Changes the way of moving. Says whether it could. */
  enter(mode: Mode): boolean {
    const { paths, streets, last } = this;
    if (mode === this.mode && !this.fixed) {
      // Whoever asks for the overview a second time gets the first view again.
      if (mode === "overview") this.show(START);
      return true;
    }
    if (mode === "overview") {
      const [x, , z] = last.eye;
      this.show(kept({ x, z, turn: last.turn, tilt: 32 * RAD, far: 420 }));
      return true;
    }
    if (!paths || !streets) return false;
    if (mode === "walk") {
      const start = startOf(this.below(), last.turn, paths, streets);
      if (!start) return false;
      this.visit = new Visit(paths, { ...start, eyes: this.ownEyes });
    } else this.flying = startFlight(last, paths);
    this.begin(mode);
    return true;
  }

  /** Walks from a place on, for example from a landmark. */
  walkAt(at: Point, turn: number, tilt?: number): boolean {
    if (!this.paths || !this.streets) return false;
    const start = this.paths.isFree(at)
      ? { at, turn, ...(tilt !== undefined && { tilt }) }
      : startOf(at, turn, this.paths, this.streets);
    if (!start) return false;
    this.visit = new Visit(this.paths, { ...start, eyes: this.ownEyes });
    this.begin("walk");
    return true;
  }

  /** Through the own eyes, or from behind. */
  see(ownEyes: boolean) {
    this.ownEyes = ownEyes;
    this.visit?.follow.see(ownEyes);
  }

  /** Looks at the town from outside. */
  show(orbit: Orbit, atOnce = false) {
    this.goal = this.orbit = kept(orbit);
    this.begin("overview");
    if (!atOnce) return;
    this.change = undefined;
    this.last = this.view();
  }

  /** Begins the opening flight. It ends in a view from outside, and the visitor goes on from there. */
  play(flight: Flight) {
    this.show(flight.end, true);
    this.flight = flight;
    this.last = flight.at(flight.gone);
  }

  /** Leaves out the rest of the opening flight. A quick flight over the whole valley would make visitors dizzy. */
  skip() {
    if (this.flight) this.show(this.flight.end, true);
  }

  /** What the address of the page asks for is there at once. */
  open(asked: Asked) {
    if ("walk" in asked) {
      // An address says what can be seen from a place, so nobody stands in the picture.
      this.see(true);
      this.walkAt(asked.walk, asked.turn, asked.tilt);
    } else if ("orbit" in asked) this.show(asked.orbit);
    else {
      const { eye, turn, tilt, wide, lean } = asked;
      this.begin("overview");
      this.fixed = { eye, turn, tilt, wide, lean };
    }
    this.change = undefined;
    this.last = this.view();
  }

  /** Turns the town by dragging it: points on the screen. */
  drag(dx: number, dy: number) {
    this.release();
    this.goal = turned(this.goal, dx * 0.005, dy * 0.004);
  }

  /** Somebody who walks or flies looks around: radians to the right and down. */
  look(right: number, down: number) {
    this.release();
    if (this.mode === "walk") {
      this.looked.turn += right;
      this.looked.tilt += down;
    } else if (this.flying) {
      this.flying.turn += right;
      this.flying.tilt = clamp(this.flying.tilt + down, STEEPEST.up, STEEPEST.down);
    }
  }

  /** Moves the picture sideways and forwards: points on the screen, which is `tall` points high. */
  pull(dx: number, dy: number, tall: number) {
    this.release();
    if (this.mode === "overview") {
      const metres = (this.goal.far * 2 * Math.tan((WIDE * RAD) / 2)) / tall;
      this.goal = shifted(
        this.goal,
        -dx * metres,
        (dy * metres) / Math.max(0.35, Math.sin(this.goal.tilt)),
      );
    } else this.push(dy * 0.02);
  }

  /** Nearer or further away. Flyers go forwards or back. */
  zoom(times: number) {
    this.release();
    if (this.mode === "overview") this.goal = zoomed(this.goal, times);
    else if (this.mode === "walk") this.looked.zoom += Math.sign(times - 1);
    else this.push(Math.log(1 / times) * 9);
  }

  /** Turns the overview around its point. */
  spin(turn: number) {
    if (this.mode === "overview") this.goal = turned(this.goal, turn, 0);
  }

  private push(by: number) {
    const { flying } = this;
    if (this.mode === "fly" && flying) {
      const high = Math.max(8, flying.eye[1] - this.ground.at(flying.eye[0], flying.eye[2]));
      const speed = by * Math.min(120, high);
      flying.speed[0] += Math.sin(flying.turn) * Math.cos(flying.tilt) * speed;
      flying.speed[1] -= Math.sin(flying.tilt) * speed;
      flying.speed[2] -= Math.cos(flying.turn) * Math.cos(flying.tilt) * speed;
    }
  }

  /** Goes on for so many seconds. Says whether another picture is needed. `isLit`: the light of the town is worked out. */
  step(time: number, wish: Wish, isLit = true): boolean {
    const { ahead, right, up, turn, tilt, faster, jump } = wish;
    const asks = faster || jump || [ahead, right, up, turn, tilt].some((one) => one !== 0);
    if (asks) this.release();
    if (this.flight) {
      this.last = this.flight.step(time, isLit);
      if (this.flight.isOver) this.skip();
      return true;
    }
    let moves = asks;
    if (!this.fixed) {
      if (this.mode === "overview") moves = this.stepOverview(time, wish) || moves;
      else if (this.mode === "walk") {
        const look = {
          turn: -this.looked.turn - turn * TURNS.side * time,
          tilt: this.looked.tilt + tilt * TURNS.down * time,
          zoom: this.looked.zoom,
          byHand: this.byHand,
        };
        this.looked = { turn: 0, tilt: 0, zoom: 0 };
        const intent = { move: { x: right, y: ahead }, run: wish.fast, faster, jump };
        moves = this.visit!.step(time, intent, look, this.atOnce) || moves;
      } else {
        this.flying = flown(this.flying!, wish, this.paths!, time);
        moves ||= !flightRests(this.flying);
      }
    }
    const view = this.view();
    if (this.change) {
      const { from, long, over } = this.change;
      const gone = (this.change.gone += time);
      if (gone < long) {
        this.last = mixed(from, view, gone / long, over);
        return true;
      }
      this.change = undefined;
      moves = true;
    }
    this.last = view;
    return moves;
  }

  private stepOverview(time: number, { ahead, right, up, turn, tilt }: Wish): boolean {
    const { far } = this.goal;
    if (ahead || right)
      this.goal = shifted(this.goal, right * far * time * 0.7, ahead * far * time * 0.7);
    if (turn || tilt) this.goal = turned(this.goal, turn * time * 1.1, tilt * time * 0.7);
    if (up) this.goal = zoomed(this.goal, Math.exp(up * time * 1.4));
    this.orbit = glided(this.orbit, this.goal, 1 - Math.exp(-time * 9));
    if (!isNear(this.orbit, this.goal)) return true;
    this.orbit = this.goal;
    return false;
  }

  /** Where the present way of moving wants the eye to be. */
  private view(): Pose {
    if (this.fixed) return this.fixed;
    if (this.mode === "walk" && this.visit) {
      const { at, heading, tilt, wide } = this.visit.follow;
      return { eye: [at.x, at.y, at.z], turn: turnOf(heading), tilt, lean: 0, wide };
    }
    if (this.mode === "fly" && this.flying) return poseOfFlight(this.flying);
    return poseOf(this.orbit, WIDE, (x, z) => this.ground.at(x, z));
  }

  private begin(mode: Mode) {
    this.mode = mode;
    this.looked = { turn: 0, tilt: 0, zoom: 0 };
    this.fixed = undefined;
    this.flight = undefined;
    if (this.atOnce) {
      this.change = undefined;
      return;
    }
    const [from, to] = [this.last, this.view()];
    const over = heightOver(from, to, (x, z) => this.ground.at(x, z));
    this.change = { from, gone: 0, long: timeBetween(from, to, over), over };
  }

  /** Ends a fixed view: the overview goes on from there. */
  private release() {
    this.skip();
    if (!this.fixed) return;
    this.fixed = undefined;
    this.begin("overview");
  }

  /** The place on the map the visitor means: where the eye is, or what the overview looks at. */
  private below(): Point {
    if (this.mode === "overview" && !this.fixed) return [this.orbit.x, this.orbit.z];
    return [this.last.eye[0], this.last.eye[2]];
  }
}
