// Materials of the plants. Their light is worked out for each corner, not for each point: leaves are so small that nobody sees
// the difference, and it is much cheaper.

import { DoubleSide, GLSL3, ShaderMaterial, type Texture } from "three";
import { AIR, light, PLACE, SCREEN } from "../materials/light.ts";
import { REACH } from "./leaves.ts";

/** Light on a plant: `n` is the way a leaf is turned, `ao` how much light gets through to it. */
const LEAF = /* glsl */ `
vec3 onLeaf(vec3 colour, vec3 n, float ao, Place here) {
  float d = dot(n, uSun);
  // Leaves let a part of the light through.
  vec3 sun = uSunLight * (max(d, 0.0) * 0.85 + 0.10 + 0.22 * max(-d, 0.0)) * here.sunny * mix(0.25, 1.0, ao);
  vec3 sky = vSky * here.open * ao / (0.52 + 0.48 * here.open);
  vec3 back = uBack * (0.6 - 0.35 * n.y) * mix(0.30, 1.0, here.warm) * ao;
  return colour * 0.3183099 * (sun + sky + back);
}
/** Beyond the crown of the plant itself, towards the sun. */
vec3 outside(vec3 p, float far) {
  return p + uSun * (far / max(0.35, length(uSun.xz)));
}
/** Every plant has its own shade of green. */
float toneOf(vec2 p) {
  return 0.84 + 0.32 * fract(sin(dot(floor(p * 5.0), vec2(12.9898, 78.233))) * 43758.5453);
}
`;

const VERTEX = /* glsl */ `
in vec4 aTint;
out vec3 vColour;
#ifdef TWIGS
in vec2 aTwig;
out vec2 vTwig;
#endif
${AIR}
${PLACE}
${LEAF}
void main() {
  vec4 p = instanceMatrix * vec4(position, 1.0);
  vec3 grown = vec3(dot(instanceMatrix[0].xyz, instanceMatrix[0].xyz), dot(instanceMatrix[1].xyz, instanceMatrix[1].xyz), dot(instanceMatrix[2].xyz, instanceMatrix[2].xyz));
  vec3 n = normalize(mat3(instanceMatrix) * (normal / grown));
  throughAir(p.xyz, n);
  Place here = placeAt(outside(p.xyz, uBeyond), vec3(0.0, 1.0, 0.0), false);
  vColour = onLeaf(pow(aTint.rgb, vec3(2.2)) * toneOf(instanceMatrix[3].xz), n, aTint.a, here);
  gl_Position = projectionMatrix * viewMatrix * p;
  #ifdef TWIGS
    vTwig = aTwig;
  #endif
}
`;

/** The small leaves on both sides of a twig, cut out of a triangle. Where they are smaller than a point nothing is cut. */
export const TWIG = /* glsl */ `
in vec2 vTwig;
float leafAt() {
  if (vTwig.y < 0.0) return 1.0;
  float side = abs(vTwig.x);
  float row = (vTwig.y - side * 0.5) * 6.0 + step(0.0, vTwig.x) * 0.5;
  float out_ = clamp(side / max(0.05, 1.0 - vTwig.y), 0.0, 1.0);
  float wide = 0.47 * sqrt(4.0 * out_ * (1.0 - out_));
  float soft = 6.0 * max(fwidth(vTwig.y) + fwidth(vTwig.x) * 0.5, 1e-4);
  float leaf = clamp((wide - abs(fract(row) - 0.5)) / soft + 0.5, 0.0, 1.0);
  return max(mix(leaf, 1.0, smoothstep(0.7, 1.6, soft)), step(side, 0.035));
}
`;

const FRAGMENT = /* glsl */ `
precision highp float;
in vec3 vColour;
in vec3 vAir;
in vec3 vClear;
out vec4 fragment;
#ifdef TWIGS
${TWIG}
#endif
${SCREEN}
void main() {
  float cover = 1.0;
  #ifdef TWIGS
    cover = leafAt();
    if (cover < 0.4) discard;
  #endif
  fragment = vec4(toScreen(vColour * vClear + vAir), cover);
}
`;

/**
 * Leaves and trunks near the visitor. `beyond` is how far the crown reaches, so a plant does not stand in its own shade. With
 * `twigs` the triangles of trees are cut into small leaves.
 */
export const leafMaterial = (beyond: number, twigs = false) =>
  new ShaderMaterial({
    glslVersion: GLSL3,
    uniforms: { ...light, uBeyond: { value: beyond } },
    // The sharp shade of the neighbours only shows on trunks.
    vertexShader: `${beyond > 2 ? "#define COARSE\n" : ""}uniform float uBeyond;\n${VERTEX}`,
    fragmentShader: FRAGMENT,
    side: DoubleSide,
    ...(twigs && { defines: { TWIGS: "" }, alphaToCoverage: true }),
  });

/** Rows of the picture: how steeply a plant is seen from above, in degrees. */
export const VIEWS = [4, 32, 62, 88];
/** Columns of the picture: six palms, two trees, a bush. */
export const COLUMNS = 9;

/**
 * Plants far away: a flat picture that faces the visitor, and an upright strip for the trunk of a palm. `aPlace` holds the foot
 * and the height, `aCorner.w` the column of the picture. Corners with `aCorner.z` 1 belong to the trunk.
 */
const FAR_VERTEX = /* glsl */ `
#define COARSE
in vec4 aPlace;
in vec4 aCorner;
uniform float uFrom;
out vec2 vIn;
out vec2 vCell;
out vec3 vSun;
out vec3 vDim;
out vec3 vWay;
out float vTrunk;
${AIR}
${PLACE}
${LEAF}
void main() {
  float column = aCorner.w;
  bool palm = column < 5.5;
  float size = palm ? ${REACH.toFixed(2)} : aPlace.w * 0.56;
  vec3 heart = aPlace.xyz + vec3(0.0, palm ? aPlace.w : aPlace.w * 0.5, 0.0);
  vec3 view = cameraPosition - heart;
  float far = length(view);
  vTrunk = aCorner.z;
  if (far < uFrom || (vTrunk > 0.5 && (!palm || far > 900.0))) {
    gl_Position = vec4(0.0, 0.0, 2.0, 1.0);
    return;
  }
  view /= far;
  vec3 side = normalize(vec3(view.z, 0.0, -view.x));
  vec3 over = cross(view, side);
  float climb = degrees(asin(clamp(view.y, 0.0, 1.0)));
  float row = climb < 18.0 ? 0.0 : climb < 47.0 ? 1.0 : climb < 75.0 ? 2.0 : 3.0;
  vec3 p;
  if (vTrunk > 0.5) p = aPlace.xyz + side * aCorner.x * 0.17 + vec3(0.0, aPlace.w * (aCorner.y * 0.5 + 0.5), 0.0);
  else p = heart + (side * aCorner.x + over * aCorner.y) * size;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
  // The light of plants beside the picture need not be worked out.
  if (abs(gl_Position.x) > gl_Position.w + 40.0) {
    gl_Position = vec4(0.0, 0.0, 2.0, 1.0);
    return;
  }
  // Every second one is shown as in a mirror.
  float turned_ = fract(aPlace.x * 3.7 + aPlace.z * 5.3) > 0.5 ? -1.0 : 1.0;
  vIn = aCorner.xy;
  vCell = vec2((column + 0.5 + aCorner.x * turned_ * 0.5) / ${COLUMNS}.0, (row + 0.5 + aCorner.y * 0.5) / ${VIEWS.length}.0);
  throughAir(p, vec3(0.0, 1.0, 0.0));
  Place here = placeAt(outside(heart, size), vec3(0.0, 1.0, 0.0), false);
  float tone = toneOf(aPlace.xz);
  vDim = tone * 0.3183099 * (vSky * here.open * 0.9 / (0.52 + 0.48 * here.open) + uBack * 0.45 * mix(0.30, 1.0, here.warm));
  vSun = tone * 0.3183099 * uSunLight * here.sunny;
  vWay = vec3(dot(side, uSun), dot(over, uSun), dot(view, uSun));
}
`;

const FAR_FRAGMENT = /* glsl */ `
precision highp float;
uniform sampler2D uPicture;
in vec2 vIn;
in vec2 vCell;
in vec3 vSun;
in vec3 vDim;
in vec3 vWay;
in vec3 vAir;
in vec3 vClear;
in float vTrunk;
out vec4 fragment;
${SCREEN}
void main() {
  if (vTrunk > 0.5) {
    vec3 n = vec3(vIn.x, 0.0, sqrt(max(0.0, 1.0 - vIn.x * vIn.x)));
    vec3 bark = vec3(0.21, 0.135, 0.085) * (vDim * 0.8 + vSun * max(0.0, dot(n, vWay)));
    fragment = vec4(toScreen(bark * vClear + vAir), 1.0);
    return;
  }
  vec4 seen = texture(uPicture, vCell);
  // Small pictures of thin leaves would fade away.
  float level = max(0.0, 0.5 * log2(max(dot(dFdx(vCell), dFdx(vCell)), dot(dFdy(vCell), dFdy(vCell))) * ${(COLUMNS * 128) ** 2}.0));
  float cover = seen.a * (1.0 + 0.28 * level);
  if (cover < 0.35) discard;
  vec3 colour = seen.rgb / max(seen.a, 0.05);
  colour *= colour;
  vec3 n = vec3(vIn, sqrt(max(0.05, 1.0 - dot(vIn, vIn))));
  float d = dot(n, vWay);
  vec3 out_ = colour * (vDim + vSun * (max(d, 0.0) * 0.8 + 0.10 + 0.2 * max(-d, 0.0)));
  fragment = vec4(toScreen(out_ * vClear + vAir), smoothstep(0.35, 0.65, cover));
}
`;

export const farMaterial = (picture: Texture, from: { value: number }) =>
  new ShaderMaterial({
    glslVersion: GLSL3,
    uniforms: { ...light, uPicture: { value: picture }, uFrom: from },
    vertexShader: FAR_VERTEX,
    fragmentShader: FAR_FRAGMENT,
    side: DoubleSide,
    alphaToCoverage: true,
  });

/** Draws the plants into their picture: only colour, and how much light gets through. */
export const pictureMaterial = (twigs = false) =>
  new ShaderMaterial({
    glslVersion: GLSL3,
    defines: twigs ? { TWIGS: "" } : {},
    vertexShader: /* glsl */ `
      in vec4 aTint;
      out vec3 vColour;
      #ifdef TWIGS
      in vec2 aTwig;
      out vec2 vTwig;
      #endif
      void main() {
        #ifdef TWIGS
          vTwig = aTwig;
        #endif
        // The square root of the light is kept, so dark places are not too coarse.
        vColour = sqrt(pow(aTint.rgb, vec3(2.2)) * aTint.a);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      precision highp float;
      in vec3 vColour;
      out vec4 c;
      #ifdef TWIGS
      ${TWIG}
      #endif
      void main() {
        #ifdef TWIGS
          if (leafAt() < 0.5) discard;
        #endif
        c = vec4(vColour, 1.0);
      }`,
    side: DoubleSide,
  });
