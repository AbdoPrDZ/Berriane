// A picture of unevenness that repeats without an edge. Reading it is much cheaper than calculating it for every point.

import {
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  RepeatWrapping,
  RGBAFormat,
} from "three";

const SIDE = 256;

/** Smooth random numbers from 0 to 1 that begin again after `period` steps. */
function smooth(u: number, v: number, period: number, seed: number): number {
  const at = (i: number, j: number) => {
    const x = ((i % period) + period) % period;
    const y = ((j % period) + period) % period;
    let h = Math.imul(x + seed * 131, 374761393) + Math.imul(y + seed * 57, 668265263);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  const [i, j] = [Math.floor(u), Math.floor(v)];
  const ease = (t: number) => t * t * (3 - 2 * t);
  const [a, b] = [ease(u - i), ease(v - j)];
  return (
    (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) +
    (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b
  );
}

function make(): DataTexture {
  const layered = (seed: number, first: number) => {
    const values = new Float32Array(SIDE * SIDE);
    for (let j = 0; j < SIDE; j++)
      for (let i = 0; i < SIDE; i++) {
        let sum = 0;
        for (
          let o = 0, period = first, weight = 0.5;
          period <= 128;
          o++, period *= 2, weight *= 0.52
        )
          sum += weight * smooth((i / SIDE) * period, (j / SIDE) * period, period, seed + o);
        values[j * SIDE + i] = sum;
      }
    let [low, high] = [Infinity, -Infinity];
    for (const value of values) {
      low = Math.min(low, value);
      high = Math.max(high, value);
    }
    return values.map((value) => (value - low) / (high - low));
  };
  const one = layered(1, 4);
  const two = layered(40, 8);
  const data = new Uint8Array(SIDE * SIDE * 4);
  const wrap = (i: number) => (i + SIDE) % SIDE;
  for (let j = 0; j < SIDE; j++)
    for (let i = 0; i < SIDE; i++) {
      const at = (x: number, y: number) => two[wrap(j + y) * SIDE + wrap(i + x)]!;
      const lean = (value: number) => Math.min(255, Math.max(0, Math.round(128 + value * 900)));
      data.set(
        [
          Math.round(one[j * SIDE + i]! * 255),
          Math.round(two[j * SIDE + i]! * 255),
          lean(at(-1, 0) - at(1, 0)),
          lean(at(0, -1) - at(0, 1)),
        ],
        (j * SIDE + i) * 4,
      );
    }
  const texture = new DataTexture(data, SIDE, SIDE, RGBAFormat);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

let made: DataTexture | undefined;
export const noise = {
  uNoise: {
    get value() {
      return (made ??= make());
    },
  },
};

/** Four numbers: two kinds of unevenness from 0 to 1, and the lean of the second one. */
export const NOISE = /* glsl */ `
uniform sampler2D uNoise;
vec4 uneven(vec2 p) { return texture(uNoise, p); }
/** The same in a branch, where the graphics card cannot find out by itself how coarse it may read. */
vec4 unevenAt(vec2 p, float coarse) { return textureLod(uNoise, p, coarse + ${Math.log2(SIDE).toFixed(1)}); }
`;
