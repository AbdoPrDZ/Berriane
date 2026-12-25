import { GLSL3, ShaderMaterial } from "three";
import { AIR, LIGHT, light } from "../../materials/light.ts";
import { legs } from "../effects/legs.ts";
import { MADE } from "./figure.ts";

/** Moves a corner with the bones of the figure. The tools of the library do the same for every figure. */
const BONES = /* glsl */ `
  vec3 objectNormal = normal;
  vec3 transformed = position;
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <skinning_vertex>
  vec4 p = modelMatrix * vec4(transformed, 1.0);
`;

/**
 * Polished armour and dark metal. They are mostly what they mirror: the sky over the walls and the ground. Whoever runs has light
 * in the legs. It runs up in them, and the armour beside it mirrors it.
 */
export const figureSurface = () =>
  new ShaderMaterial({
    name: "figure",
    glslVersion: GLSL3,
    uniforms: { ...light, uShine: legs.shine, uRuns: legs.runs, uHot: legs.hot },
    vertexShader: /* glsl */ `
#include <skinning_pars_vertex>
in vec3 color;
/** How metallic, how rough, how much it shines by itself, and how much it sees of its surroundings. */
in vec4 ${MADE};
out vec3 vPlace;
out vec3 vColour;
out vec4 vMade;
out float vHigh;
${AIR}
void main() {
  ${BONES}
  vPlace = p.xyz;
  vColour = color;
  vMade = ${MADE};
  vHigh = position.y;
  throughAir(vPlace, normalize(mat3(modelMatrix) * objectNormal));
  gl_Position = projectionMatrix * viewMatrix * p;
}
`,
    fragmentShader: /* glsl */ `
precision highp float;
in vec3 vPlace;
in vec3 vColour;
in vec4 vMade;
in float vHigh;
uniform float uShine;
uniform float uRuns;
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

  // Light of its own is as bright on the screen at noon as in the evening.
  float own = 1.0 / uExposure;
  float leg = uShine * smoothstep(1.02, 0.5, vHigh);
  float wave = 0.72 + 0.28 * sin(vHigh * 17.0 - uRuns);
  colour += mix(vec3(0.05, 0.36, 1.0), vec3(1.0, 0.27, 0.02), uHot) * leg * wave * (0.22 + 1.5 * away + 0.5 * metal) * (0.35 + 0.65 * smoothstep(0.75, 0.0, vHigh)) * own;
  // A lamp is brightest where it looks at somebody.
  vec3 lamp = vColour * mix(0.7, 1.7, facing) + vec3(0.25) * pow(facing, 9.0);
  lamp = mix(lamp, mix(vec3(0.3, 0.95, 1.35), vec3(1.4, 0.62, 0.16), uHot) * mix(1.6, 4.2, facing) * wave, leg);
  float sole = leg * smoothstep(0.034, 0.012, vHigh);
  colour = mix(colour, lamp * own, max(vMade.z, sole));
  fragment = finished(colour);
}
`,
  });

/** The figure as the sun sees it: only its form. */
export const figureShade = () =>
  new ShaderMaterial({
    name: "figure shade",
    glslVersion: GLSL3,
    vertexShader: /* glsl */ `
#include <skinning_pars_vertex>
void main() {
  ${BONES}
  gl_Position = projectionMatrix * viewMatrix * p;
}
`,
    fragmentShader: "precision mediump float; out vec4 c; void main() { c = vec4(1.0); }",
  });
