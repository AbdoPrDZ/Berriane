import { EDGE, KINDS } from "../../core/cover.ts";
import { REACH, SQUARES } from "../../core/patches.ts";
import { GRAIN } from "../materials/grain.ts";
import { LAYER } from "../materials/layers.ts";
import { AIR, LIGHT } from "../materials/light.ts";
import { NOISE } from "../materials/noise.ts";

export const LAND_VERTEX = /* glsl */ `
in vec4 aPiece;
uniform highp sampler2D uHeights[3];
uniform vec4 uGrids[3];
uniform vec3 uEye;
out vec3 vPlace;
${AIR}

float inGrid(highp sampler2D heights, vec4 grid, vec2 p) {
  vec2 last = vec2(textureSize(heights, 0) - 2);
  vec2 u = clamp((p - grid.xy) / grid.z, vec2(0.0), last + 0.999);
  ivec2 i = ivec2(u);
  vec2 f = u - vec2(i);
  return mix(
    mix(texelFetch(heights, i, 0).r, texelFetch(heights, i + ivec2(1, 0), 0).r, f.x),
    mix(texelFetch(heights, i + ivec2(0, 1), 0).r, texelFetch(heights, i + ivec2(1, 1), 0).r, f.x), f.y);
}
bool covers(highp sampler2D heights, vec4 grid, vec2 p) {
  return all(greaterThanEqual(p, grid.xy)) && all(lessThanEqual(p, grid.xy + vec2(textureSize(heights, 0) - 1) * grid.z));
}
float groundAt(vec2 p) {
  float y;
  if (covers(uHeights[0], uGrids[0], p)) y = inGrid(uHeights[0], uGrids[0], p);
  else if (covers(uHeights[1], uGrids[1], p)) y = inGrid(uHeights[1], uGrids[1], p);
  else y = inGrid(uHeights[2], uGrids[2], p);
  return y;
}

void main() {
  float square = aPiece.z / ${SQUARES}.0;
  vec2 p = aPiece.xy + position.xz * aPiece.z;
  float y = groundAt(p);
  // Corners glide onto the next coarser net before it takes over, so nothing jumps and no gap opens.
  float force = aPiece.w;
  for (int i = 0; i < 2; i++) {
    float reach = square * ${SQUARES}.0 * ${REACH.toFixed(2)};
    float t = max(force, smoothstep(0.72, 0.98, distance(uEye, vec3(p.x, y, p.y)) / reach));
    vec2 coarse = floor(p / (square * 2.0) + 0.001) * square * 2.0;
    if (t > 0.0) {
      p = mix(p, coarse, t);
      y = groundAt(p);
    }
    if (t < 1.0) break;
    square *= 2.0;
    force = 0.0;
  }
  float d = max(square, 2.0);
  vec3 up = normalize(vec3(groundAt(p - vec2(d, 0)) - groundAt(p + vec2(d, 0)), 2.0 * d, groundAt(p - vec2(0, d)) - groundAt(p + vec2(0, d))));
  vPlace = vec3(p.x, y, p.y);
  throughAir(vPlace, up);
  gl_Position = projectionMatrix * viewMatrix * vec4(vPlace, 1.0);
}
`;

export const LAND_FRAGMENT = /* glsl */ `
precision highp float;
in vec3 vPlace;
out vec4 fragment;
uniform sampler2D uCover[2];
uniform vec4 uCoverFrames[2];
uniform sampler2D uKinds;
uniform sampler2D uLand;
uniform vec4 uLandFrame;
#define GROUND
${LIGHT}
${NOISE}
${GRAIN}

const vec3 SEEN = vec3(0.969, 0.751, 0.270);
const vec3 SOIL = vec3(0.44, 0.285, 0.175);
const vec3 STONY = vec3(0.50, 0.365, 0.25);
const vec3 ROCK = vec3(0.42, 0.285, 0.195);
const vec3 SAND = vec3(0.55, 0.40, 0.265);
const vec3 GARDEN = vec3(0.150, 0.100, 0.058);
const vec3 CROP = vec3(0.105, 0.128, 0.045);
const vec3 ASPHALT = vec3(0.136, 0.131, 0.119);
const vec3 WORN = vec3(0.40, 0.295, 0.195);
const vec3 CONCRETE = vec3(0.45, 0.375, 0.29);
const vec3 DUST = vec3(0.54, 0.345, 0.19);
const vec3 PAVED = vec3(0.46, 0.39, 0.31);

void main() {
  vec2 p = vPlace.xz;
  vec3 up = normalize(vTurn);
  float far = distance(cameraPosition, vPlace);
  vec2 dx = dFdx(p), dy = dFdy(p);

  vec4 cover = vec4(0.0);
  int kind = 0;
  vec2 a = (p - uCoverFrames[0].xy) / uCoverFrames[0].zw;
  vec2 b = (p - uCoverFrames[1].xy) / uCoverFrames[1].zw;
  float cell = 3.0;
  if (all(greaterThan(a, vec2(0.002))) && all(lessThan(a, vec2(0.998)))) {
    cover = textureGrad(uCover[0], a, dx / uCoverFrames[0].zw, dy / uCoverFrames[0].zw);
    kind = int(textureLod(uKinds, a, 0.0).r * 255.0 + 0.5);
    cell = 0.5;
  } else if (all(greaterThan(b, vec2(0.0))) && all(lessThan(b, vec2(1.0)))) {
    cover = textureGrad(uCover[1], b, dx / uCoverFrames[1].zw, dy / uCoverFrames[1].zw);
  }

  vec4 wide_ = uneven(p / 610.0);
  vec4 near_ = uneven(p / 47.0 + 0.37);
  float slow = wide_.r * 0.65 + near_.r * 0.35;
  float quick = near_.g;
  float rough = (quick - 0.5) * 0.8;
  float soft = max(length(dx), length(dy)) * 0.7;
  float street = smoothstep(-soft - 0.12, soft + 0.12, (cover.r * 255.0 - 128.0) / 127.0 * ${EDGE.street}.0 + rough * 0.25);
  float wadi = smoothstep(-2.0, 2.5, (cover.g * 255.0 - 128.0) / 127.0 * ${EDGE.wadi}.0 + (slow - 0.5) * 9.0 + rough * 3.0);
  // Metres from the edge of the asphalt, up to 8 on both sides.
  float tar = (cover.b * 255.0 - 128.0) / 127.0 * ${EDGE.street}.0;
  float asphalt = smoothstep(-soft - 0.2, soft + 0.2, tar + rough * 0.5);
  float garden = smoothstep(0.10, 0.40, cover.a + (slow - 0.5) * 0.15) * (1.0 - street) * (1.0 - wadi);
  float steep = smoothstep(0.90, 0.78, up.y + rough * 0.05);

  // The colour of the land as the satellite saw it, where neither palms nor roofs hide it.
  vec2 l = (p - uLandFrame.xy) / uLandFrame.zw;
  vec2 inLand = smoothstep(vec2(0.0), vec2(0.04), l) * smoothstep(vec2(1.0), vec2(0.96), l);
  vec3 seen = texture(uLand, clamp(l, 0.0, 1.0)).rgb;
  // Its brightness is made for the eye, not for light, so only the differences from its usual colour are used.
  vec3 ratio = seen / SEEN;
  // Roofs look grey from above, and would leave pink and blue patches.
  ratio = mix(vec3(dot(ratio, vec3(0.3, 0.6, 0.1))), ratio, 0.3);
  vec3 tint = mix(vec3(1.0), clamp(ratio, 0.5, 1.4), inLand.x * inLand.y * (1.0 - garden) * 0.8);

  // Two surfaces at the most.
  int one = ${LAYER.soil}, two = ${LAYER.stony};
  vec3 oneColour = SOIL * tint, twoColour = STONY * tint;
  float share = smoothstep(0.36, 0.62, slow + rough * 0.18 + (1.0 - up.y) * 2.5);
  if (steep > 0.02) { two = ${LAYER.rock}; twoColour = ROCK * tint; share = max(steep, share * 0.4); }
  if (wadi > 0.02) { two = ${LAYER.sand}; twoColour = SAND * (0.92 + slow * 0.16); share = wadi * mix(0.5, 1.0, smoothstep(0.36, 0.56, quick * 0.55 + near_.b * 0.45)); }
  if (garden > 0.02) {
    // Small beds with low banks of earth between them: some are green, some are dug, some lie waste.
    vec2 bed = vec2(p.x * 0.985 + p.y * 0.174, p.y * 0.985 - p.x * 0.174) / vec2(11.0, 6.5);
    bed.x += 0.5 * mod(floor(bed.y), 2.0);
    float lot = fract(sin(dot(floor(bed), vec2(127.1, 311.7))) * 43758.5453);
    vec2 rim = (0.5 - abs(fract(bed) - 0.5)) * vec2(11.0, 6.5);
    float bank = smoothstep(0.45, 0.15, min(rim.x, rim.y) + rough * 0.3) * smoothstep(160.0, 50.0, far);
    vec3 grown = mix(GARDEN, CROP, smoothstep(0.52, 0.60, lot) * (0.55 + quick * 0.5));
    grown = mix(grown * (0.75 + 0.5 * fract(lot * 7.0)), GARDEN * 1.7, bank);
    oneColour = mix(oneColour, grown * (0.75 + slow * 0.5), garden);
    share *= 1.0 - garden;
  }
  // Beside a road people walk and park: the earth is trodden, and no stones lie there.
  float trodden = smoothstep(-7.9, -4.5, tar + rough * 2.0) * (1.0 - garden) * (1.0 - wadi);
  if (trodden > 0.02 && kind == ${KINDS.none}) {
    oneColour = mix(oneColour, WORN * (0.88 + quick * 0.24), trodden * 0.85);
    share *= 1.0 - trodden * 0.85;
  }
  if (kind == ${KINDS.cemetery}) { two = ${LAYER.stony}; twoColour = STONY * 1.08; share = 0.8; }
  if (kind == ${KINDS.rock}) { two = ${LAYER.rock}; twoColour = ROCK * 1.05; share = clamp(0.35 + rough * 1.5, 0.0, 1.0); }
  if (kind == ${KINDS.square}) { two = ${LAYER.paving}; twoColour = PAVED; share = 0.95; }
  if (kind == ${KINDS.pitch}) { two = ${LAYER.asphalt}; twoColour = vec3(0.13, 0.28, 0.13); share = 1.0; }
  if (street > 0.02 && kind != ${KINDS.square}) {
    if (asphalt > 0.5) {
      // The wind lays dust on it: much along the edges, little where cars drive.
      float dust = max(smoothstep(1.9, -0.3, tar + rough * 1.6) * 0.75, smoothstep(0.45, 0.85, quick * 0.6 + slow * 0.55) * 0.28);
      two = ${LAYER.asphalt};
      twoColour = mix(ASPHALT, WORN * 0.85, dust);
      share = max(street * asphalt, share * (1.0 - street));
    }
    else if (kind == ${KINDS.paved}) {
      two = ${LAYER.paving};
      // Rain runs off in the middle, where the stones lie a little deeper.
      float inside_ = (cover.r * 255.0 - 128.0) / 127.0 * ${EDGE.street}.0;
      float gutter = smoothstep(2.05, 2.35, inside_) * smoothstep(90.0, 30.0, far);
      twoColour = PAVED * (0.92 + quick * 0.2) * (1.0 - 0.3 * gutter);
      share = street;
    } else if (cell < 1.0) {
      // Worn concrete, with ochre earth lying on it and in its holes.
      two = ${LAYER.worn};
      twoColour = CONCRETE * (0.84 + quick * 0.3);
      oneColour = mix(oneColour, DUST, street);
      float bare = smoothstep(0.42, 0.72, uneven(p / 9.0).r * 0.5 + near_.b * 0.2 + quick * 0.3);
      share = mix(share, 0.12 + 0.80 * bare, street);
    }
    else { two = ${LAYER.soil}; twoColour = SOIL * 1.12; share = street; }
  }

  vec3 colour;
  vec2 lean = vec2(0.0);
  float high = 0.5;
  if (far < 420.0) {
    vec2 q = p;
    float coarse = coarseOf(dx, dy);
    // Rock on a slope is looked at from the side, so its layers lie level.
    bool side = two == ${LAYER.rock} && up.y < 0.86;
    vec2 r = side ? vec2(abs(up.x) > abs(up.z) ? p.y : p.x, vPlace.y) : p;
    Grain g = grainAt(one, q, coarse);
    if (share > 0.02) {
      Grain h = grainAt(two, r, coarse);
      // The higher points of a surface stay on top.
      float t = clamp((share * 1.6 - 0.3) + (h.high - g.high) * 0.55 * (1.0 - abs(share * 2.0 - 1.0)), 0.0, 1.0);
      colour = mix(oneColour * g.bright, twoColour * h.bright, t);
      g = blend(g, h, t);
    } else colour = oneColour * g.bright;
    // Further away only the usual colour stays, or the eye would see the picture repeat.
    float fade = smoothstep(260.0, 50.0, far);
    colour = mix(mix(oneColour, twoColour, share), colour, 0.25 + 0.75 * fade);
    lean = g.lean * fade;
    high = mix(0.5, g.high, fade);
  } else colour = mix(oneColour, twoColour, share);
  colour *= 0.80 + 0.40 * slow;

  // The height model is too smooth for these hills. Their rough skin is drawn as light and shade only.
  float wild = (1.0 - street) * (1.0 - garden) * (1.0 - wadi) * smoothstep(0.02, 0.10, 1.0 - up.y + 0.03 * smoothstep(300.0, 1200.0, length(p)));
  vec2 skin = ((uneven(p / 330.0).ba - 0.5) * 0.9 + (near_.ba - 0.5) * 0.55) * wild;
  up = normalize(up + vec3(skin.x, 0.0, skin.y));
  colour *= 1.0 + (near_.g - 0.5) * 0.35 * wild;

  vec3 fine = normalize(up + vec3(lean.x, 0.0, -lean.y) * 0.9);
  Place here = placeAt(vPlace, vec3(0.0, 1.0, 0.0), false);
  here.open *= 0.72 + 0.56 * min(high, 0.5);
  fragment = finished(lit(colour, up, fine, here));
}
`;
