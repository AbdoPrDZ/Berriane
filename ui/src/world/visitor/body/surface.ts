import {
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  GLSL3,
  ShaderMaterial,
  type IUniform,
} from "three";
import { AIR, LIGHT, light } from "../../materials/light.ts";
import { glow } from "../effects/glow.ts";
import { HUBS, MADE } from "./drone.ts";

/**
 * Paint, metal and glass. They are partly what they mirror: the sky over the walls and the ground. The faster it flies, the more its
 * white lights become blue, and orange at the highest speed.
 */
export const droneSurface = () =>
  new ShaderMaterial({
    name: "drone",
    glslVersion: GLSL3,
    uniforms: { ...light, uShine: glow.shine, uHot: glow.hot },
    vertexShader: /* glsl */ `
in vec3 color;
/** How metallic, how rough, how much it shines by itself, and how much it sees of its surroundings. */
in vec4 ${MADE};
out vec3 vPlace;
out vec3 vColour;
out vec4 vMade;
${AIR}
void main() {
  vec4 p = modelMatrix * vec4(position, 1.0);
  vPlace = p.xyz;
  vColour = color;
  vMade = ${MADE};
  throughAir(vPlace, normalize(mat3(modelMatrix) * normal));
  gl_Position = projectionMatrix * viewMatrix * p;
}
`,
    fragmentShader: /* glsl */ `
precision highp float;
in vec3 vPlace;
in vec3 vColour;
in vec4 vMade;
uniform float uShine;
uniform float uHot;
out vec4 fragment;
${LIGHT}
void main() {
  vec3 n = normalize(vTurn);
  vec3 way = normalize(cameraPosition - vPlace);
  Place here = placeAt(vPlace, n, false);
  float metal = vMade.x, rough = vMade.y, sees = vMade.w;
  float facing = clamp(dot(n, way), 0.0, 1.0);
  float away = (1.0 - facing) * (1.0 - facing);
  away *= away;

  // What it mirrors: ground below, walls beside it in an alley, and the sky over them.
  vec3 to = reflect(-way, n);
  float soft_ = 0.03 + rough * 0.4;
  vec3 ground = uBack * 0.3183 * mix(0.25, 0.8, here.warm);
  float rim = mix(0.75, 0.0, here.open);
  vec3 above = skyAt(vec3(to.x, max(to.y, 0.015), to.z)) * mix(0.5, 1.0, here.open);
  vec3 seen = mix(ground, above, smoothstep(rim - 0.06 - soft_, rim + 0.05 + soft_, to.y));
  float sun = dot(n, uSun);
  float meets = max(dot(n, normalize(uSun + way)), 0.0);
  seen += uSunLight * here.sunny * max(sun, 0.0) * pow(meets, mix(320.0, 20.0, rough)) * mix(1.6, 0.2, rough);

  vec3 base = mix(vec3(0.045), vColour, metal);
  vec3 colour = lit(vColour, n, n, here) * (1.0 - metal * 0.8) * sees;
  colour += seen * (base + (1.0 - rough) * 0.75 * away) * sees;

  // Light of its own is as bright on the screen at noon as in the evening. The red lights behind stay red.
  float white = step(0.5, vColour.b);
  vec3 lamp = mix(vColour, mix(vec3(0.25, 0.8, 1.35), vec3(1.4, 0.55, 0.14), uHot), white * uShine);
  lamp = lamp * mix(0.9, 1.7, facing) + vec3(0.25) * pow(facing, 9.0) * white;
  colour = mix(colour, lamp / uExposure, vMade.z);
  fragment = finished(colour);
}
`,
  });

/** The drone as the sun sees it: only its form. */
export const droneShade = () =>
  new ShaderMaterial({
    name: "drone shade",
    glslVersion: GLSL3,
    side: DoubleSide,
    vertexShader: /* glsl */ `
    void main() {
      gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0);
    }`,
    fragmentShader: "precision mediump float; out vec4 c; void main() { c = vec4(1.0); }",
  });

/** How dark a turning propeller is, from its middle to its tips: metres, and a share. */
const VEIL = [
  [0.012, 0.42],
  [0.05, 0.24],
  [0.12, 0.16],
  [0.165, 0.3],
  [0.174, 0],
] as const;
const PIECES = 28;

/** Four propellers that turn too fast to be seen: each one is a thin veil. */
export function veilShape() {
  const [at, strong, index]: [number[], number[], number[]] = [[], [], []];
  for (const { x, y, z } of HUBS) {
    const first = strong.length;
    for (const [far, dark] of VEIL)
      for (let i = 0; i < PIECES; i++) {
        const angle = (i / PIECES) * Math.PI * 2;
        at.push(x + Math.cos(angle) * far, y + 0.004, z + Math.sin(angle) * far);
        strong.push(dark);
      }
    for (let ring = 0; ring + 1 < VEIL.length; ring++)
      for (let i = 0; i < PIECES; i++) {
        const [a, b] = [first + ring * PIECES + i, first + ring * PIECES + ((i + 1) % PIECES)];
        index.push(a, b, a + PIECES, b, b + PIECES, a + PIECES);
      }
  }
  const shape = new BufferGeometry();
  shape.setAttribute("position", new BufferAttribute(new Float32Array(at), 3));
  shape.setAttribute("strong", new BufferAttribute(new Float32Array(strong), 1));
  shape.setIndex(index);
  return shape;
}
/** `power` is how fast they turn, from 0 to 1. */
export const veilSurface = (power: IUniform<number>) =>
  new ShaderMaterial({
    name: "veil",
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    uniforms: { uPower: power },
    vertexShader: /* glsl */ `
    attribute float strong; varying float vStrong;
    void main() {
      vStrong = strong;
      gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0);
    }`,
    fragmentShader: /* glsl */ `
    uniform float uPower; varying float vStrong;
    void main() { gl_FragColor = vec4(vec3(0.012), vStrong * uPower); }`,
  });
