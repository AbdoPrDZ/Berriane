import { useMemo } from "react";
import { BackSide, GLSL3, Mesh, ShaderMaterial, SphereGeometry } from "three";
import { light, SCREEN, SKY } from "./materials/light.ts";
import { ORDER } from "./order.ts";

const VERTEX = /* glsl */ `
out vec3 vWay;
void main() {
  vWay = position;
  gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
  // As far away as possible.
  gl_Position.z = gl_Position.w * 0.999999;
}
`;

const FRAGMENT = /* glsl */ `
precision highp float;
in vec3 vWay;
out vec4 fragment;
${SKY}
${SCREEN}
uniform vec3 uSunLight;
void main() {
  vec3 way = normalize(vWay);
  vec3 colour = skyAt(way);
  float off = acos(clamp(dot(way, uSun), -1.0, 1.0));
  float edge = 0.0047;
  colour += uSunLight * 60.0 * smoothstep(edge * 1.15, edge * 0.85, off);
  // Tiny differences hide the steps between the colours of the screen.
  float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5;
  fragment = vec4(toScreen(colour) + uDirect * grain / 255.0, 1.0);
}
`;

export function Sky() {
  const mesh = useMemo(() => {
    const material = new ShaderMaterial({
      glslVersion: GLSL3,
      uniforms: { ...light },
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      side: BackSide,
      depthWrite: false,
    });
    const mesh = new Mesh(new SphereGeometry(1, 24, 16), material);
    mesh.frustumCulled = false;
    // Drawn last, so only where nothing else is.
    mesh.renderOrder = ORDER.sky;
    return mesh;
  }, []);
  return <primitive object={mesh} />;
}
