import {
  BufferAttribute,
  BufferGeometry,
  CustomBlending,
  Mesh,
  OneFactor,
  OneMinusSrcAlphaFactor,
  ShaderMaterial,
  Vector3,
} from "three";
import type { Vec3 } from "../../../core/space.ts";
import { ORDER } from "../../order.ts";
import { glow } from "./glow.ts";

/** Metres from the middle to the edge, and how far over the ground it lies. */
const REACH = 1.5;
const HIGH = 0.03;

/** What the drone does to the ground below it: a little less sky reaches it, and more of its own light. */
export function createUnder() {
  const shape = new BufferGeometry();
  const corners = [-1, 0, -1, 1, 0, -1, -1, 0, 1, 1, 0, 1];
  shape.setAttribute("position", new BufferAttribute(new Float32Array(corners), 3));
  shape.setIndex([0, 2, 1, 1, 2, 3]);
  const material = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    blending: CustomBlending,
    blendSrc: OneFactor,
    blendDst: OneMinusSrcAlphaFactor,
    uniforms: {
      uAt: { value: new Vector3() },
      /** The direction in which the ground looks. */
      uUp: { value: new Vector3(0, 1, 0) },
      /** How far the drone is over it, in metres. */
      uOver: { value: 0 },
      uShine: glow.shine,
      uHot: glow.hot,
    },
    vertexShader: /* glsl */ `
    uniform vec3 uAt; uniform vec3 uUp;
    varying vec2 vSpot;
    void main() {
      vSpot = position.xz;
      vec3 at = uAt + vec3(position.x, ${HIGH}, position.z) * vec3(${REACH}, 1.0, ${REACH});
      at.y -= dot(uUp.xz, position.xz) * ${REACH} / max(uUp.y, 0.5);
      gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
    }`,
    fragmentShader: /* glsl */ `
    uniform float uOver; uniform float uShine; uniform float uHot;
    varying vec2 vSpot;
    void main() {
      float far = length(vSpot);
      float near = 1.0 / (1.0 + uOver * 2.5);
      // Close to the ground the dark spot is small and deep, and from high above it is wide and faint.
      float dark = 0.55 * near * near * pow(max(0.0, 1.0 - far / mix(0.75, 0.32, near)), 1.5);
      float glow = uShine * near * pow(max(0.0, 1.0 - far), 2.5) * 0.55;
      gl_FragColor = vec4(mix(vec3(0.05, 0.36, 1.0), vec3(1.0, 0.3, 0.03), uHot) * glow, dark);
    }`,
  });
  const mesh = new Mesh(shape, material);
  mesh.name = "under";
  mesh.frustumCulled = false;
  mesh.renderOrder = ORDER.lights - 1;
  const { uAt, uUp, uOver } = material.uniforms as {
    uAt: { value: Vector3 };
    uUp: { value: Vector3 };
    uOver: { value: number };
  };
  return {
    mesh,
    frame(at: Vec3, foot: number, up: Vec3) {
      uAt.value.set(at.x, foot, at.z);
      uUp.value.set(up.x, up.y, up.z);
      uOver.value = Math.max(0, at.y - foot);
    },
    dispose() {
      shape.dispose();
      material.dispose();
    },
  };
}
