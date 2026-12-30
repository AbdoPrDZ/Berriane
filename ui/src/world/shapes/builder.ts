// Collects the triangles of everything that is built, in the form the material `solid` wants. It knows nothing of
// Three.js, so it also works in the background and in the tests.

import { proofNumber, type Proof } from "../../core/proof.ts";
import { triangles, type Point } from "../../core/shapes.ts";
import { LAYER, type Layer } from "../materials/layers.ts";

export type Place = [x: number, y: number, z: number];

/** What a finished shape hands to the graphics card. */
export interface Solid {
  position: Float32Array;
  normal: Int8Array;
  look: Uint8Array;
  wall: Int16Array;
  index: Uint32Array;
  /** Where each house begins: its number and the place in `index`, one after the other. Only for shapes of many houses. */
  parts?: number[];
}

export const buffersOf = ({ position, normal, look, wall, index }: Solid) =>
  [position, normal, look, wall, index].map(({ buffer }) => buffer as ArrayBuffer);

/** Red, green and blue from 0 to 1, as on the screen. */
export type Colour = readonly [number, number, number];
export const colour = (hex: string): Colour => {
  const value = parseInt(hex.slice(1), 16);
  return [(value >> 16) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255];
};
export const mixed = (a: Colour, b: Colour, share: number): Colour => [
  a[0] + (b[0] - a[0]) * share,
  a[1] + (b[1] - a[1]) * share,
  a[2] + (b[2] - a[2]) * share,
];
export const lighter = ([r, g, b]: Colour, by: number): Colour => [r * by, g * by, b * by];

export interface Paint {
  colour: Colour;
  layer: Layer;
  /** From 0 to 1. */
  worn?: number | undefined;
  /** Under a roof: no sun from above, and little sky. */
  covered?: boolean | undefined;
  /** The openings of a flat wall in the town, a number up to 79. Only the material `solid(true)` knows it. */
  style?: number | undefined;
}

const byte = (v: number) => Math.min(255, Math.max(0, Math.round(v * 255)));
const cm = (v: number) => Math.min(32767, Math.max(-32768, Math.round(v * 100)));

export class Builder {
  private position: number[] = [];
  private normal: number[] = [];
  private look: number[] = [];
  private wall: number[] = [];
  private index: number[] = [];
  /** Where the shape of what comes next is from. */
  proof: Proof | undefined;
  private readonly parts: number[] = [];

  /** What comes next belongs to the house of this number, so it can be left out later. */
  begin(house: number) {
    this.parts.push(house, this.index.length);
  }

  get triangles() {
    return this.index.length / 3;
  }
  get corners() {
    return this.position.length / 3;
  }

  /** One corner. `along` and `up` are metres on its wall, `tall` is how high the wall is. */
  corner(at: Place, normal: Place, paint: Paint, along = 0, up = 0, tall = 0): number {
    this.position.push(...at);
    this.normal.push(...normal);
    this.look.push(...paint.colour.map(byte), LAYER[paint.layer] + 16 * proofNumber(this.proof));
    this.wall.push(
      cm(along),
      cm(up),
      cm(tall),
      Math.round((paint.worn ?? 0) * 100) + (paint.covered ? 200 : 0) + (paint.style ?? 0) * 400,
    );
    return this.corners - 1;
  }

  triangle(a: number, b: number, c: number) {
    this.index.push(a, b, c);
  }

  /** Four corners, counter-clockwise for somebody who looks at the front. */
  quad(
    corners: [Place, Place, Place, Place],
    paint: Paint,
    on?: { along: [number, number]; up: [number, number]; tall: number },
  ) {
    const [a, b, c, d] = corners;
    const normal = facing(a, b, c, d);
    const [s, t] = on?.along ?? [0, Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2])];
    const [low, high] = on?.up ?? [0, Math.hypot(d[0] - a[0], d[1] - a[1], d[2] - a[2])];
    const tall = on?.tall ?? high;
    const first = this.corner(a, normal, paint, s, low, tall);
    this.corner(b, normal, paint, t, low, tall);
    this.corner(c, normal, paint, t, high, tall);
    this.corner(d, normal, paint, s, high, tall);
    this.index.push(first, first + 1, first + 2, first, first + 2, first + 3);
  }

  /**
   * An upright wall from `a` to `b`, seen from its left side when walking from `a` to `b` on the map with south at the
   * bottom. That is the outside of a ring that runs clockwise. `from` is the height of its foot.
   */
  upright(
    a: Point,
    b: Point,
    low: number,
    high: number,
    paint: Paint,
    on: { foot?: number; tall?: number; along?: number } = {},
  ) {
    if (high - low < 0.005) return;
    const { foot = low, along = 0 } = on;
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    this.quad(
      [
        [b[0], low, b[1]],
        [a[0], low, a[1]],
        [a[0], high, a[1]],
        [b[0], high, b[1]],
      ],
      paint,
      { along: [along + long, along], up: [low - foot, high - foot], tall: on.tall ?? high - foot },
    );
  }

  /** A level surface over a ring, seen from above, or from below. */
  level(ring: Point[], y: number, paint: Paint, below = false) {
    const first = this.corners;
    const turn = below ? -1 : 1;
    for (const [x, z] of ring) this.corner([x, y, z], [0, turn, 0], paint, x, z);
    const list = triangles(ring);
    const clockwise = area(ring) > 0;
    for (let i = 0; i < list.length; i += 3) {
      const [a, b, c] = [list[i]!, list[i + 1]!, list[i + 2]!];
      if (clockwise === below) this.index.push(first + a, first + b, first + c);
      else this.index.push(first + a, first + c, first + b);
    }
  }

  /** A level band between two rings with the same number of corners, the first one outside. */
  band(outer: Point[], inner: Point[], y: number, paint: Paint) {
    outer.forEach((a, i) => {
      const k = (i + 1) % outer.length;
      const [b, c, d] = [outer[k]!, inner[k]!, inner[i]!];
      this.quad(
        [
          [b[0], y, b[1]],
          [a[0], y, a[1]],
          [d[0], y, d[1]],
          [c[0], y, c[1]],
        ],
        paint,
      );
    });
  }

  finish(): Solid {
    return {
      position: new Float32Array(this.position),
      // Four numbers each, because graphics cards read four bytes at once.
      normal: Int8Array.from({ length: this.corners * 4 }, (_, i) =>
        i % 4 === 3 ? 0 : Math.round(this.normal[Math.floor(i / 4) * 3 + (i % 4)]! * 127),
      ),
      look: new Uint8Array(this.look),
      wall: new Int16Array(this.wall),
      index: new Uint32Array(this.index),
      ...(this.parts.length > 0 && { parts: this.parts }),
    };
  }
}

function area(ring: Point[]) {
  let sum = 0;
  ring.forEach(([x, z], i) => {
    const [u, v] = ring[(i + 1) % ring.length]!;
    sum += x * v - u * z;
  });
  return sum;
}

/** The direction a quad looks, also when two of its corners are the same. */
function facing(a: Place, b: Place, c: Place, d: Place): Place {
  const [ux, uy, uz] = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  const [vx, vy, vz] = [d[0] - b[0], d[1] - b[1], d[2] - b[2]];
  const n: Place = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
  const long = Math.hypot(...n) || 1;
  return [n[0] / long, n[1] / long, n[2] / long];
}
