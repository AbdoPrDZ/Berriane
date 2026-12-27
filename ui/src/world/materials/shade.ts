// The surface of everything that throws a shade near the visitor: only its form counts.

import { GLSL3, ShaderMaterial } from "three";

let one: ShaderMaterial | undefined;
export const shade = () =>
  (one ??= new ShaderMaterial({
    name: "shade",
    glslVersion: GLSL3,
    vertexShader: /* glsl */ `
      void main() {
        vec4 p = vec4(position, 1.0);
        #ifdef USE_INSTANCING
          p = instanceMatrix * p;
        #endif
        gl_Position = projectionMatrix * viewMatrix * modelMatrix * p;
      }`,
    fragmentShader: "precision mediump float; out vec4 c; void main() { c = vec4(1.0); }",
  }));
