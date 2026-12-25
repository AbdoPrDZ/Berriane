import { BufferAttribute, BufferGeometry, Mesh, type ShaderMaterial } from "three";

/** The corners go straight to the screen, without a camera. */
export const SHEET = "void main() { gl_Position = vec4(position, 1.0); }";

/** One triangle that covers the whole picture, for programs that work on pictures. */
export function sheetOf(material: ShaderMaterial) {
  const shape = new BufferGeometry();
  const corners = new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]);
  shape.setAttribute("position", new BufferAttribute(corners, 3));
  const sheet = new Mesh(shape, material);
  sheet.frustumCulled = false;
  return sheet;
}
