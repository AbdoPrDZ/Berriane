import { GLSL3, ShaderMaterial, type Texture } from "three";
import { AIR, LIGHT, light } from "../materials/light.ts";

const VERTEX = /* glsl */ `
in vec2 aPage;
out vec2 vPage;
out vec3 vPlace;
${AIR}
void main() {
  vPlace = position;
  vPage = aPage;
  throughAir(position, normal);
  gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
}
`;
const FRAGMENT = /* glsl */ `
precision highp float;
in vec2 vPage;
in vec3 vPlace;
out vec4 fragment;
uniform sampler2D uPages;
${LIGHT}
void main() {
  vec3 n = normalize(vTurn);
  vec3 colour = pow(texture(uPages, vPage).rgb, vec3(2.2));
  fragment = finished(lit(colour, n, n, placeAt(vPlace, n, false)));
}
`;

/** The surface of all written boards. `pages` is the picture that holds their writing. */
export const writing = (pages: Texture) =>
  new ShaderMaterial({
    glslVersion: GLSL3,
    uniforms: { ...light, uPages: { value: pages } },
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
  });
