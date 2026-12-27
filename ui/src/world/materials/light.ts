// The light every surface shares: sun, sky, light from the ground, haze, and how bright it all looks in the end.
// All materials use the same numbers, so a change of the light reaches everything at once.

import {
  ClampToEdgeWrapping,
  DataArrayTexture,
  type DepthTexture,
  DataTexture,
  FloatType,
  HalfFloatType,
  LinearFilter,
  Matrix4,
  NearestFilter,
  RedFormat,
  RGBAFormat,
  RGFormat,
  Vector2,
  Vector3,
  Vector4,
  type Texture,
} from "three";
import { SHADE_BASE, toHalf } from "../../core/half.ts";
import { ZONES } from "../../lighting/frames.ts";
import { SKY_TALL, SKY_WIDE } from "../../core/sky.ts";

/** A picture of one point, used until the real one is there. */
const dot = (value: number[]) => {
  const one = new DataTexture(
    new Float32Array(value),
    1,
    1,
    value.length === 1 ? RedFormat : RGBAFormat,
    FloatType,
  );
  one.minFilter = one.magFilter = NearestFilter;
  one.needsUpdate = true;
  return one as Texture;
};

const [WIDE, TALL] = [ZONES.ksar.nx, ZONES.ksar.nz];
const COUNT = WIDE * TALL;
const NEVER = toHalf(-1000);
/** The same few numbers again and again. Copying what is there already is a hundred times faster than counting through. */
function repeated<Row extends Uint16Array | Uint8Array>(row: Row, first: number[]): Row {
  row.set(first);
  for (let done = first.length; done < row.length; done *= 2)
    row.copyWithin(done, 0, Math.min(done, row.length - done));
  return row;
}
/** One layer for each zone. `coarse` is how many points of the shade one point covers. */
function layered(data: Uint16Array | Uint8Array, coarse: 1 | 2) {
  const texture = new DataArrayTexture(data, WIDE / coarse, TALL / coarse, 3);
  if (coarse === 1) Object.assign(texture, { format: RGFormat, type: HalfFloatType });
  texture.minFilter = texture.magFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

export const light = {
  uSun: { value: new Vector3(0, 1, 0) },
  uSunLight: { value: new Vector3(1, 1, 1) },
  uRound: { value: Array.from({ length: 9 }, () => new Vector3()) },
  uBack: { value: new Vector3() },
  uSkyPicture: { value: dot([0.5, 0.5, 0.5, 1]) },
  uExposure: { value: 1 },
  /** Haze per metre, metres until it is half as thick, height it begins at. */
  uHaze: { value: new Vector3(0.00006, 500, 520) },
  /** 1 when the colours go straight to the screen, 0 when a finishing step follows. */
  uDirect: { value: 1 },
  /** Up to which height a place is in the shade, and the height of its ground: a layer for each zone of `lighting/frames.ts`. */
  uShade: {
    value: layered(repeated(new Uint16Array(COUNT * 6), [NEVER, 0]), 1),
  },
  /** How much sky the ground sees, its height, how high the surroundings are, how much sunlit ground is near. */
  uAround: {
    value: layered(repeated(new Uint8Array((COUNT / 4) * 12), [255, 0, 255, 255]), 2),
  },
  /** Corner and size of the zones. */
  uFrames: {
    value: Object.values(ZONES).map(
      ({ x0, z0, nx, nz, step }) => new Vector4(x0, z0, nx * step, nz * step),
    ),
  },
  /** How much of the shade of each zone is there, from 0 to 1. */
  uKnown: { value: [0, 0, 0] },
  uPoint: { value: new Vector2(1, 1) },
  /** The sharp shade near the visitor: its picture, the way into it, and how far it reaches. */
  uNearMap: { value: null as DepthTexture | null },
  uNear: { value: new Matrix4() },
  /** Metres that one point of it covers. 0 while there is none. */
  uNearStep: { value: 0 },
};

export function skyTexture(picture: Float32Array): DataTexture {
  const half = new Uint16Array(picture.length);
  for (let i = 0; i < half.length; i++) half[i] = toHalf(picture[i]!);
  const texture = new DataTexture(half, SKY_WIDE, SKY_TALL, RGBAFormat, HalfFloatType);
  texture.minFilter = texture.magFilter = LinearFilter;
  texture.wrapS = texture.wrapT = ClampToEdgeWrapping;
  texture.needsUpdate = true;
  return texture;
}

/** The colour of the sky in a direction. */
export const SKY = /* glsl */ `
uniform vec3 uSun;
uniform sampler2D uSkyPicture;
vec3 skyAt(vec3 way) {
  float high = asin(clamp(way.y, -1.0, 1.0));
  float row = 0.5 + 0.5 * sign(high) * sqrt(abs(high) / 1.5707963);
  vec2 a = way.xz / max(length(way.xz), 1e-4);
  vec2 b = uSun.xz / max(length(uSun.xz), 1e-4);
  float turn = acos(clamp(dot(a, b), -1.0, 1.0)) / 3.14159265;
  return textureLod(uSkyPicture, (vec2(turn, row) * vec2(${SKY_WIDE - 1}.0, ${SKY_TALL - 1}.0) + 0.5) / vec2(${SKY_WIDE}.0, ${SKY_TALL}.0), 0.0).rgb;
}
`;

/** The pictures of the light that were worked out in advance. Two parts of a program may need them. */
const SHADES = /* glsl */ `
#ifndef SHADES
#define SHADES
uniform highp sampler2DArray uShade;
uniform vec4 uFrames[3];
uniform float uNearStep;
#endif
`;

/** For the corners of a shape: the way it is turned, the light of the sky on it, and the air before it. */
export const AIR = /* glsl */ `
${SKY}
${SHADES}
uniform vec3 uHaze;
uniform vec3 uRound[9];
out vec3 vAir;
out vec3 vClear;
out vec3 vSky;
out vec3 vTurn;
out float vHill;
/** The light of the whole sky on a surface. Its relief is added for every point. */
vec3 skyRound(vec3 n) {
  return max(vec3(0.0),
    uRound[0] * 0.282095 +
    (uRound[1] * n.y + uRound[2] * n.z + uRound[3] * n.x) * 0.488603 +
    (uRound[4] * n.x * n.y + uRound[5] * n.y * n.z + uRound[7] * n.x * n.z) * 1.092548 +
    uRound[6] * 0.315392 * (3.0 * n.z * n.z - 1.0) +
    uRound[8] * 0.546274 * (n.x * n.x - n.y * n.y));
}
void throughAir(vec3 p, vec3 n) {
  // Hills far away are not in the sharp shade near the visitor.
  vHill = 1.0;
  if (uNearStep > 0.0) {
    vec2 hill = textureLod(uShade, vec3((p.xz - uFrames[2].xy) / uFrames[2].zw, 2.0), 0.0).rg;
    vHill = smoothstep(-0.6, 0.6, max(p.y - ${SHADE_BASE}.0, hill.g) - hill.r);
  }
  vec3 way = p - cameraPosition;
  float far = length(way);
  way /= max(far, 1e-3);
  float fall = 0.6931 / uHaze.y;
  float start = exp(-max(cameraPosition.y - uHaze.z, 0.0) * fall);
  float slope = way.y * fall * far;
  float thick = uHaze.x * far * start * (abs(slope) > 1e-3 ? (1.0 - exp(-slope)) / slope : 1.0);
  vClear = exp(-thick * vec3(0.92, 1.0, 1.12));
  vTurn = n;
  vSky = skyRound(n);
  vAir = skyAt(normalize(vec3(way.x, max(way.y, 0.0) + 0.03, way.z))) * (1.0 - vClear);
}
`;

/** The last step for every colour. */
export const SCREEN = /* glsl */ `
uniform float uExposure;
uniform float uDirect;
vec3 toScreen(vec3 colour) {
  if (uDirect < 0.5) return colour;
  // ACES in the form of S. Hill, which keeps colours from getting harsh.
  colour *= uExposure;
  colour = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777) * colour;
  colour = (colour * (colour + 0.0245786) - 0.000090537) / (colour * (0.983729 * colour + 0.4329510) + 0.238081);
  colour = clamp(mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602) * colour, 0.0, 1.0);
  // The curve of the screen, within a hundredth.
  vec3 t = sqrt(colour);
  return t * (0.41772 + t * (36.58759 - 6.17535 * t)) / (1.0 + 30.0 * t);
}
`;

/** What is known about a place: whether the sun reaches it, and how much sky it sees. Needs the direction of the sun. */
export const PLACE = /* glsl */ `
${SHADES}
uniform vec3 uSunLight;
uniform vec3 uBack;
uniform float uKnown[3];
uniform mediump sampler2DArray uAround;
uniform highp sampler2DShadow uNearMap;
uniform mat4 uNear;

struct Place { float sunny; float open; float warm; };

/** Sun, sky and surroundings of a place, from the pictures worked out in advance. These see only the roof over a covered place. */
Place placeAt(vec3 p, vec3 n, bool covered) {
  // Just in front of a wall, not in it.
  vec2 q = p.xz + n.xz * 0.45;
  vec2 a = abs((q - uFrames[0].xy) / uFrames[0].zw - 0.5);
  vec2 b = abs((q - uFrames[1].xy) / uFrames[1].zw - 0.5);
  int zone = max(a.x, a.y) < 0.499 ? 0 : max(b.x, b.y) < 0.499 ? 1 : 2;
  vec4 frame = uFrames[zone];
  vec2 shade = textureLod(uShade, vec3((q - frame.xy) / frame.zw, float(zone)), 0.0).rg;
  float limit = shade.r;
  vec4 around = textureLod(uAround, vec3((q + n.xz * 0.45 - frame.xy) / frame.zw, float(zone)), 0.0);
  // Beyond the valley nothing is known, so the sun shines.
  vec2 e = abs((q - frame.xy) / frame.zw - 0.5);
  if (max(e.x, e.y) > 0.499) limit = -1000.0;
  float y = p.y - ${SHADE_BASE}.0;
#ifdef GROUND
  // Far away the ground is drawn with a coarse net, so its own height would be wrong here.
  if (limit > -900.0) y = shade.g;
#endif
  Place here;
  // With a low sun, level ground lies only a few centimetres above the shade of the point before it.
  here.sunny = smoothstep(-0.42, 0.05, y - limit);
  if (covered) here.sunny = 0.0;
#ifndef COARSE
  if (uNearStep > 0.0) {
    vec3 s = (uNear * vec4(p + n * (0.03 + uNearStep * 1.6), 1.0)).xyz;
    vec2 edge = abs(s.xy - 0.5) * 2.0;
    float inside_ = smoothstep(1.0, 0.86, max(edge.x, edge.y));
    if (inside_ > 0.0) {
      // The graphics card mixes four points by itself, so two readings make a soft edge.
      vec2 r = vec2(0.75, 0.35) / vec2(textureSize(uNearMap, 0));
      float sharp = 0.5 * (texture(uNearMap, vec3(s.xy + r, s.z)) + texture(uNearMap, vec3(s.xy - r, s.z)));
      sharp *= vHill;
      here.sunny = mix(here.sunny, sharp, inside_);
    }
  }
#endif
  // The higher a place lies between its neighbours, the more sky it sees.
  float up = clamp((y - around.g * 127.5) / max(around.b * 31.9, 0.5), 0.0, 1.0);
  here.open = covered ? 0.34 : mix(0.12 + 0.88 * around.r, 1.0, up * up);
  here.warm = around.a;
  here.sunny = mix(1.0, here.sunny, uKnown[zone]);
  here.open = mix(1.0, here.open, uKnown[zone]);
  return here;
}
`;

/** What the fragment programs of all surfaces have in common. Their corners need `AIR`. */
export const LIGHT = /* glsl */ `
${SKY}
${SCREEN}
uniform vec3 uRound[9];
in vec3 vAir;
in vec3 vClear;
in vec3 vSky;
in vec3 vTurn;
in float vHill;
${PLACE}

/** Light that a dull surface sends to the eye. \`flat_\` is its shape, \`fine\` the same with its relief. */
vec3 lit(vec3 colour, vec3 flat_, vec3 fine, Place here) {
  float facing = smoothstep(-0.02, 0.06, dot(flat_, uSun));
  vec3 sun = uSunLight * max(dot(fine, uSun), 0.0) * facing * here.sunny;
  vec3 turned_ = (fine - vTurn) * 0.488603;
  vec3 sky = max(vec3(0.0), vSky + uRound[1] * turned_.y + uRound[2] * turned_.z + uRound[3] * turned_.x) * here.open;
  // Light goes back and forth between walls that face each other, so a narrow place gets more than its strip of sky.
  sky *= 1.0 / (0.52 + 0.48 * here.open);
  // Light from sunlit ground, and in a narrow place from the sunlit tops of its walls.
  vec3 back = uBack * mix(0.80, 0.90 - 0.60 * fine.y, here.open) * mix(0.30, 1.0, here.warm) * mix(0.75, 1.0, here.open);
  return colour * 0.3183099 * (sun + sky + back);
}

vec4 finished(vec3 colour) {
  return vec4(toScreen(colour * vClear + vAir), 1.0);
}
`;

/** Puts the light of a zone into the pictures. */
export function setLight(zone: number, shade: Uint16Array, around: Uint8Array) {
  for (const [{ value: texture }, part] of [
    [light.uShade, shade],
    [light.uAround, around],
  ] as const) {
    (texture.image.data as Uint8Array | Uint16Array).set(part, part.length * zone);
    texture.addLayerUpdate(zone);
    texture.needsUpdate = true;
  }
}
