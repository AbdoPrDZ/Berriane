// Walking: on which height somebody stands, and where they can go.

import type { Ground } from "./ground.ts";
import { boxOf, inside, type Box, type Point } from "./shapes.ts";
import type { Vec3 } from "./space.ts";
import { STEP_HIGH } from "./stairs.ts";
import type { Body, Walls } from "./walls.ts";

/** Ground that was built: a terrace, a slope, a step. Each corner has its own height. */
export interface Floor {
  ring: Point[];
  heights: number[];
}

/** Somebody who stands or walks. `foot` is the height of the ground below them. */
export interface Walker {
  x: number;
  z: number;
  foot: number;
}

/** Somebody who may also be in the air: their feet are at the height `y`, over the ground at the height `foot`. */
export interface Leaper extends Walker {
  y: number;
}

/** What a step led to. `lost` is the part of the way that a wall took, from 0 to 1. */
export interface Step extends Leaper {
  grounded: boolean;
  ceiling: boolean;
  lost: number;
}

export const EYE = 1.7;
export const RADIUS = 0.28;
/** From the feet to the top of the head. */
const TALL = 1.8;
/** Up to this height a step is climbed, and up to the other one somebody steps down. */
const UP = STEP_HIGH * 2.2;
const DOWN = 0.55;
/** Steeper than this, open ground is not climbed. */
const STEEP = 1.1;

const CELL = 4;

export class Paths {
  readonly ground: Ground;
  readonly walls: Walls;
  private readonly floors = new Map<string, { floor: Floor; box: Box }[]>();

  constructor(ground: Ground, walls: Walls, floors: readonly Floor[]) {
    this.ground = ground;
    this.walls = walls;
    for (const floor of floors) {
      const box = boxOf(floor.ring);
      for (let i = Math.floor(box.x0 / CELL); i <= box.x1 / CELL; i++)
        for (let j = Math.floor(box.z0 / CELL); j <= box.z1 / CELL; j++) {
          const key = `${i},${j}`;
          const list = this.floors.get(key);
          if (list) list.push({ floor, box });
          else this.floors.set(key, [{ floor, box }]);
        }
    }
  }

  /** The height somebody stands on who comes from the height `foot`: the highest one they can step on. */
  heightAt([x, z]: Point, foot = Infinity): number {
    const land = this.ground.at(x, z);
    let best = land;
    for (const { floor, box } of this.floors.get(
      `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`,
    ) ?? []) {
      if (x < box.x0 || x > box.x1 || z < box.z0 || z > box.z1) continue;
      const high = heightOn(floor, [x, z]);
      if (high !== undefined && high > best && high <= foot + UP) best = high;
    }
    return best;
  }

  /** Whether somebody can stand there. */
  isFree(p: Point): boolean {
    return this.walls.isFree(p, bodyAt(this.heightAt(p)));
  }

  /** Puts somebody on the ground there. */
  stand([x, z]: Point): Walker {
    return { x, z, foot: this.heightAt([x, z]) };
  }

  /**
   * Walks so many metres east and south, along the walls that are in the way. Somebody in the air has their feet at the height `y`:
   * they pass over an edge, and still over no wall. So nobody ever gets onto a grave, into a garden or onto a house.
   */
  walk({ x, z, foot }: Walker, east: number, south: number, y?: number): Walker {
    let height = foot;
    const goes = (from: Point, to: Point) => {
      const next = this.heightAt(to, y === undefined ? height : Math.max(y - UP, height));
      if (y !== undefined && next <= y) {
        height = next;
        return true;
      }
      const rise = next - height;
      if (rise > UP || (rise < -DOWN && y === undefined)) return false;
      const far = Math.hypot(to[0] - from[0], to[1] - from[1]);
      const land = this.ground.at(...to) - this.ground.at(...from);
      if (next === this.ground.at(...to) && rise > 0.02 && land > far * STEEP) return false;
      height = next;
      return true;
    };
    const [nx, nz] = this.walls.slide([x, z], [x + east, z + south], bodyAt(foot, y), goes);
    return { x: nx, z: nz, foot: height };
  }

  /** Goes on by so many metres to the east, up and to the south: on the ground, or in the air. */
  step({ x, y, z, foot }: Leaper, by: Vec3, grounded: boolean): Step {
    const flies = !grounded || by.y > 0;
    const next = this.walk({ x, z, foot }, by.x, by.z, flies ? y : undefined);
    const far = Math.hypot(by.x, by.z);
    const lost = far > 1e-6 ? 1 - Math.hypot(next.x - x, next.z - z) / far : 0;
    if (!flies) return { ...next, y: next.foot, grounded, ceiling: false, lost };
    const top = this.walls.under([next.x, next.z], y + TALL) - TALL - 0.02;
    const ceiling = by.y > 0 && y + by.y > top;
    const high = ceiling ? Math.max(y, top) : y + by.y;
    const lands = by.y <= 0 && high <= next.foot;
    return { ...next, y: Math.max(high, next.foot), grounded: lands, ceiling, lost };
  }

  /** How far a small ball gets from a place in a direction, up to `most` metres, before it meets a house or the ground. */
  sight(from: Vec3, way: Vec3, most: number, radius: number): number {
    const isFree = (far: number) => {
      const p: Point = [from.x + way.x * far, from.z + way.z * far];
      const y = from.y + way.y * far;
      return (
        y - radius > this.heightAt(p, y - radius) &&
        this.walls.isFree(p, { radius, low: y - radius, high: y + radius, seesPast: true })
      );
    };
    const steps = Math.ceil(most / (radius * 0.8));
    let free = 0;
    for (let i = 1; i <= steps; i++) {
      let far = (most * i) / steps;
      if (isFree(far)) {
        free = far;
        continue;
      }
      // The exact place, so the view does not jump from step to step.
      for (let k = 0; k < 6; k++) {
        const middle = (free + far) / 2;
        if (isFree(middle)) free = middle;
        else far = middle;
      }
      return free;
    }
    return most;
  }
}

/**
 * A step that can be climbed is no wall, and neither is a passage above the head. Somebody in the air is as tall as from the ground
 * to their head, so a wall is in the way however high they jump.
 */
const bodyAt = (foot: number, y = foot): Body => ({
  radius: RADIUS,
  low: foot + 0.3,
  high: Math.max(foot, y) + TALL,
});

/** The height of a floor, which is made of triangles around its first corner. */
function heightOn({ ring, heights }: Floor, p: Point): number | undefined {
  if (!inside(p, ring)) return undefined;
  const [a, ha] = [ring[0]!, heights[0]!];
  let nearest = Infinity;
  let height = ha;
  for (let i = 1; i + 1 < ring.length; i++) {
    const [b, c] = [ring[i]!, ring[i + 1]!];
    const whole = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
    if (Math.abs(whole) < 1e-9) continue;
    const u = ((p[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (p[1] - a[1])) / whole;
    const v = ((b[0] - a[0]) * (p[1] - a[1]) - (p[0] - a[0]) * (b[1] - a[1])) / whole;
    const out = Math.max(0, -u, -v, u + v - 1);
    if (out >= nearest) continue;
    nearest = out;
    height = ha + (heights[i]! - ha) * u + (heights[i + 1]! - ha) * v;
  }
  return height;
}
