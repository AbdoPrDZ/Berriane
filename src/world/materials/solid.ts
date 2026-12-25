// The material of everything that is built, and of rocks: walls, roofs, doors, stones, tiles.
//
// Each corner carries: `aLook`, a colour and the number of its surface, with 16 times the number of its proof on top; `aWall`, in centimetres, how far along the wall
// and how high above its foot it lies, how high the wall is, and how weathered (0 to 100) it is. 200 more means that it
// lies under a roof.

import { Color, DoubleSide, FrontSide, GLSL3, ShaderMaterial } from "three";
import { PROOF_COLOURS, PROOFS } from "../../core/proof.ts";
import { BAY, BAYS, KIND, METALS } from "../architecture/town/bays.ts";
import { GRAIN, grain } from "./grain.ts";
import { LAYER } from "./layers.ts";
import { AIR, LIGHT, light } from "./light.ts";
import { NOISE, noise } from "./noise.ts";

/** 1 colours everything by where its shape comes from. */
export const evidence = { uProof: { value: 0 } };
const proofs = PROOFS.map((one) => {
  const { r, g, b } = new Color(PROOF_COLOURS[one]);
  return `vec3(${[r, g, b].map((v) => v.toFixed(4)).join(", ")})`;
});

const VERTEX = /* glsl */ `
uniform float uProof;
const vec3 PROOFS[${proofs.length}] = vec3[](${proofs.join(", ")});
in vec4 aLook;
in vec4 aWall;
out vec3 vPlace;
out vec3 vColour;
out vec4 vWall;
// The number of the surface, and whether it is covered. Both are the same at the three corners of a triangle. As "flat" they
// would double the cost of all corners (7 ms for the whole town): Direct3D then sends each triangle through one more step.
out vec2 vKind;
#ifdef TOWN
out float vStyle;
#endif
${AIR}
void main() {
  vec4 p = vec4(position, 1.0);
  vec3 n = normal;
  #ifdef USE_INSTANCING
    p = instanceMatrix * p;
    // Right for turned things whose sides grow differently.
    vec3 grown = vec3(dot(instanceMatrix[0].xyz, instanceMatrix[0].xyz), dot(instanceMatrix[1].xyz, instanceMatrix[1].xyz), dot(instanceMatrix[2].xyz, instanceMatrix[2].xyz));
    n = mat3(instanceMatrix) * (n / grown);
  #endif
  vPlace = p.xyz;
  vColour = pow(aLook.rgb, vec3(2.2));
  vWall = aWall * 0.01;
  #ifdef TOWN
    vStyle = floor(vWall.w / 4.0);
    vWall.w -= vStyle * 4.0;
  #endif
  float number = floor(aLook.a * 255.0 + 0.5);
  float proof = floor(number / 16.0);
  vKind = vec2(number - 16.0 * proof, step(1.5, vWall.w));
  if (uProof > 0.5 && proof > 0.5) {
    // Light and dark parts can still be told apart.
    float bright = dot(vColour, vec3(0.3, 0.59, 0.11));
    vColour = PROOFS[int(proof) - 1] * (0.55 + 0.8 * min(bright, 0.8));
  }
  vWall.w -= 2.0 * vKind.y;
  throughAir(vPlace, n);
  gl_Position = projectionMatrix * viewMatrix * p;
}
`;

const FRAGMENT = /* glsl */ `
precision highp float;
in vec3 vPlace;
in vec3 vColour;
in vec4 vWall;
in vec2 vKind;
out vec4 fragment;
${LIGHT}
${NOISE}
${GRAIN}
#ifdef TOWN
in float vStyle;
${BAYS}
/** How much of a point as large as \`size\` lies between \`-half_\` and \`half_\`. */
float within(float at, float half_, float size) {
  return clamp((min(half_, at + size * 0.5) - max(-half_, at - size * 0.5)) / size, 0.0, 1.0);
}
/** The painted foot and the openings of a flat wall. */
vec3 withHoles(vec3 colour, vec2 size, out float hollow, out float pane) {
  int style = int(vStyle + 0.5);
  int levels = (style & 3) + 1, side = (style >> 2) & 3, variant = style >> 4;
  float high = vWall.z / float(levels);
  int storey = clamp(int(floor(vWall.y / high)), 0, levels - 1);
  float bay = floor(vWall.x / ${BAY.toFixed(2)});
  if (side > 0) colour = mix(colour, FEET[variant].rgb, 0.7 * clamp((FEET[variant].a - vWall.y) / size.y + 0.5, 0.0, 1.0) * step(0.1, FEET[variant].a));
  Hole hole = holeAt(int(bay + 0.5), storey, side, variant);
  hollow = pane = 0.0;
  if (hole.kind == 0) return colour;
  vec2 half_ = vec2(hole.size.x, hole.size.z - hole.size.y) * 0.5;
  vec2 p = vec2(vWall.x - (bay + 0.5) * ${BAY.toFixed(2)}, vWall.y - float(storey) * high - (hole.size.y + hole.size.z) * 0.5);
  hollow = within(p.x, half_.x, size.x) * within(p.y, half_.y, size.y);
  if (hollow <= 0.0) return colour;
  if (hole.kind == ${KIND.glass}) pane = hollow * step(0.02, abs(p.x));
  vec3 inner = hole.kind == ${KIND.shutters} ? WOODS[variant] : hole.kind >= ${KIND.door} ? METALS[int(hole.lot * ${METALS.length}.0)] : DARK;
  // Slats, bars and the two leaves of a door, as long as they are wider than a point.
  if (hole.kind == ${KIND.shutters} || hole.kind == ${KIND.shop}) inner *= 1.0 - 0.3 * step(0.5, fract(p.y / 0.11)) * smoothstep(0.08, 0.03, size.y);
  if (hole.kind != ${KIND.shop}) inner *= 1.0 - 0.45 * within(p.x, 0.02, max(size.x, 0.04)) * smoothstep(0.2, 0.05, size.x);
  // The wall above and beside it throws a shade into the opening.
  inner *= mix(0.5, 1.0, smoothstep(half_.y, half_.y - 0.16, p.y));
  return mix(colour, inner, hollow);
}
#endif
void main() {
  int layer = int(vKind.x + 0.5);
  bool covered = vKind.y > 0.5;
  vec3 n = normalize(vTurn);
  #ifdef BOTH_SIDES
    if (!gl_FrontFacing) n = -n;
  #endif
  float far = distance(cameraPosition, vPlace);
  bool flat_ = abs(n.y) > 0.72;
  vec3 along = flat_ ? vec3(1.0, 0.0, 0.0) : normalize(vec3(-n.z, 0.0, n.x));
  vec3 over = flat_ ? vec3(0.0, 0.0, -1.0) : cross(n, along) * -1.0;
  if (!flat_ && over.y < 0.0) over = -over;
  bool stone = layer == ${LAYER.rock};
  vec2 uv = flat_ ? vec2(vPlace.x, -vPlace.z) : stone ? vec2(dot(vPlace, along), vPlace.y) : vWall.xy;
  vec2 dx = dFdx(uv), dy = dFdy(uv);
  float near_ = smoothstep(150.0, 30.0, far);
  float coarse = coarseOf(dx, dy);
  #ifdef TOWN
    float rim = max(fwidth(vWall.y), 0.01);
  #endif

  vec4 wide_ = unevenAt(uv / 9.0 + vPlace.y * 0.003, coarse - 3.17);
  vec3 colour = vColour * (0.90 + 0.20 * wide_.r);
  vec2 lean = vec2(0.0);
  float high = 0.5;
  bool plaster = layer <= ${LAYER.worn};
  float pane = 0.0;
  if (layer == ${LAYER.glass}) {
    colour = vColour;
    pane = 1.0;
  } else if (far < 150.0) {
    Grain g = grainAt(layer, uv, coarse);
    if (plaster) {
      // Where the render has fallen off, the stones show.
      vec4 small = unevenAt(uv / 2.7 + 0.31, coarse - 1.43);
      float bare = vWall.w * smoothstep(0.80, 0.86, small.r * 0.55 + wide_.g * 0.45 + (flat_ ? -1.0 : 0.10 * smoothstep(1.4, 0.0, vWall.y)));
      if (bare > 0.01) {
        Grain h = grainAt(${LAYER.stone}, uv, coarse);
        g = blend(g, h, bare);
        colour = mix(colour, vec3(0.40, 0.30, 0.205), bare * 0.7);
      }
      // Render that was made anew in places has another tone.
      colour *= 1.0 - 0.09 * vWall.w * smoothstep(0.50, 0.53, wide_.r * 0.6 + small.r * 0.4);
      float close_ = smoothstep(26.0, 8.0, far);
      if (close_ > 0.0) {
        // Fine cracks, only here and there.
        float line = abs(small.g - 0.5 + (g.high - 0.5) * 0.10);
        float crack = smoothstep(0.008, 0.001, line) * smoothstep(0.60, 0.74, wide_.g) * close_ * vWall.w;
        colour *= 1.0 - 0.38 * crack;
        g.high -= 0.4 * crack;
      }
      // Made by hand: no wall is quite even.
      g.lean = g.lean * 0.7 + (wide_.ba - 0.5) * 0.16 + (small.ba - 0.5) * 0.13;
    }
    colour *= mix(1.0, g.bright, 0.25 + 0.75 * near_);
    lean = g.lean * near_;
    high = mix(0.5, g.high, near_);
  }
  if (plaster && !flat_) {
    // Splashes and dust darken the foot, rain draws lines down from the edge of the roof.
    float foot = smoothstep(1.1, 0.0, vWall.y + (wide_.g - 0.5) * 1.3);
    float top = 0.0;
    if (vWall.z - vWall.y < 4.9 && vWall.w > 0.0) {
      vec2 rain = unevenAt(vec2(uv.x / 4.3, 0.13 + vWall.y * 0.004), coarse - 2.1).rg;
      top = smoothstep(0.4 + 4.5 * rain.r, 0.0, vWall.z - vWall.y) * smoothstep(0.58, 0.82, rain.g);
    }
    colour *= 1.0 - vWall.w * (0.30 * foot + 0.24 * top);
    colour = mix(colour, colour * vec3(1.06, 0.95, 0.86), foot * vWall.w);
  } else if (plaster) {
    colour *= 0.86 + 0.28 * wide_.b;
  }
  #ifdef TOWN
    if (!flat_ && layer == ${LAYER.render} && far < 1600.0) {
      float hollow;
      vec3 with_ = withHoles(colour, max(vec2(length(vec2(dx.x, dy.x)), length(vec2(dx.y, dy.y))), 0.004), hollow, pane);
      float seen = smoothstep(1600.0, 900.0, far);
      colour = mix(colour, with_, seen);
      lean *= 1.0 - hollow;
      pane *= seen;
    }
  #endif
  vec3 fine = normalize(n + (along * lean.x + over * lean.y) * 0.8);
  Place here = placeAt(vPlace, n, covered);
  here.open *= 0.72 + 0.56 * min(high, 0.5);
  #ifdef TOWN
    if (flat_ && vWall.z > 0.0) {
      // A terrace lies deeper than the edge around it. This one is flat, so the edge and its shade are drawn.
      float inner = clamp((vWall.y - 0.24) / rim + 0.5, 0.0, 1.0);
      float reach = vWall.z * dot(vec2(cos(vWall.x), sin(vWall.x)), uSun.xz) / max(uSun.y, 0.05);
      float shade = inner * (1.0 - clamp((vWall.y - 0.24 - reach) / rim + 0.5, 0.0, 1.0));
      here.sunny *= 1.0 - shade * step(0.0, reach);
      here.open *= mix(1.0, mix(0.62, 1.0, smoothstep(0.0, 1.6, vWall.y - 0.24)), inner);
      colour *= mix(1.06, 1.0, inner);
    }
  #endif
  vec3 out_ = lit(colour, n, fine, here);
  if (pane > 0.0) {
    // The sky in a pane of glass. No pane is quite even.
    vec3 way = normalize(cameraPosition - vPlace);
    vec3 m = normalize(n + (along * (wide_.b - 0.5) + over * (wide_.a - 0.5)) * 0.12);
    float edge = 0.10 + 0.90 * pow(1.0 - max(dot(way, m), 0.0), 5.0);
    out_ += skyAt(reflect(-way, m)) * edge * here.open * pane;
  } else if (layer >= ${LAYER.tiles}) {
    // Tiles and metal shine a little.
    vec3 way = normalize(cameraPosition - vPlace);
    vec3 half_ = normalize(way + uSun);
    float edge = 0.04 + 0.96 * pow(1.0 - max(dot(way, fine), 0.0), 5.0);
    out_ += uSunLight * here.sunny * pow(max(dot(fine, half_), 0.0), 60.0) * 0.6 * step(0.0, dot(n, uSun));
    out_ += skyAt(reflect(-way, fine)) * edge * here.open * 0.35;
  }
  fragment = finished(out_);
}
`;

const make = (bothSides: boolean, town = false) =>
  new ShaderMaterial({
    glslVersion: GLSL3,
    uniforms: { ...light, ...grain, ...noise, ...evidence },
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    side: bothSides ? DoubleSide : FrontSide,
    defines: { ...(bothSides && { BOTH_SIDES: "" }), ...(town && { TOWN: "" }) },
  });

let front: ShaderMaterial | undefined;
let far: ShaderMaterial | undefined;
/**
 * One material for all of them, so the graphics card has little to change between things. The simple houses of the town have
 * another one, which draws their windows and the edges of their terraces.
 */
export const solid = (town = false) =>
  town ? (far ??= make(false, true)) : (front ??= make(false));
