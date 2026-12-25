// The pictures of the surfaces, as one texture with many layers.

import {
  DataArrayTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  RepeatWrapping,
  RGBAFormat,
  UnsignedByteType,
} from "three";
import { inBackground } from "../../data/background.ts";
import { fileAddress } from "../../data/load.ts";
import { LAYERS } from "./layers.ts";

const empty = (value: number[]) => {
  const one = new DataArrayTexture(
    Uint8Array.from({ length: LAYERS.length * 4 }, (_, i) => value[i % 4]!),
    1,
    1,
    LAYERS.length,
  );
  one.needsUpdate = true;
  return one;
};

export const grain = {
  uGrain: { value: empty([128, 128, 128, 160]) },
};

const loaded = new Map<string, Promise<DataArrayTexture>>();

function load(level: string): Promise<DataArrayTexture> {
  const known = loaded.get(level);
  if (known) return known;
  const made = inBackground("layers", {
    colour: fileAddress(`textures/colour-${level}.avif`),
    relief: fileAddress(`textures/relief-${level}.avif`),
  }).then(({ data, side }) => {
    const texture = new DataArrayTexture(data, side, side, LAYERS.length);
    texture.format = RGBAFormat;
    texture.type = UnsignedByteType;
    texture.wrapS = texture.wrapT = RepeatWrapping;
    texture.magFilter = LinearFilter;
    texture.minFilter = LinearMipmapLinearFilter;
    texture.generateMipmaps = true;
    texture.needsUpdate = true;
    return texture;
  });
  loaded.set(level, made);
  return made;
}

export async function loadGrain(level: "base" | "high") {
  grain.uGrain.value = await load(level);
}

const sizes = LAYERS.map(({ size }) => size.toFixed(2)).join(", ");
const depths = LAYERS.map(({ deep }) => deep.toFixed(2)).join(", ");

/**
 * Reads a layer: brightness as a share of the usual one, lean across and along, and height from 0 to 1. Every reading of a
 * picture costs a simple graphics chip about a millisecond for the whole screen, so all four lie in one.
 */
export const GRAIN = /* glsl */ `
uniform highp sampler2DArray uGrain;
const float SIZES[${LAYERS.length}] = float[${LAYERS.length}](${sizes});
const float DEPTHS[${LAYERS.length}] = float[${LAYERS.length}](${depths});
struct Grain { float bright; vec2 lean; float high; };
/** How coarse a picture may be read: between the sharper and the softer choice for ground seen at a flat angle. */
float coarseOf(vec2 dx, vec2 dy) {
  return 0.25 * log2(max(dot(dx, dx), 1e-12) * max(dot(dy, dy), 1e-12));
}
Grain grainAt(int layer, vec2 metres, float coarse) {
  float s = 1.0 / SIZES[layer];
  vec4 r = textureLod(uGrain, vec3(metres * s, float(layer)), coarse + log2(float(textureSize(uGrain, 0).x) * s));
  Grain g;
  g.bright = r.r * r.r * 4.0;
  g.lean = (r.gb * 2.0 - 1.0) * DEPTHS[layer];
  g.high = r.a;
  return g;
}
Grain blend(Grain a, Grain b, float t) {
  return Grain(mix(a.bright, b.bright, t), mix(a.lean, b.lean, t), mix(a.high, b.high, t));
}
`;
