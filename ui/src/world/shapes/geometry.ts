import { BufferAttribute, BufferGeometry } from "three";
import type { Solid } from "./builder.ts";

export function geometryOf({ position, normal, look, wall, index }: Solid): BufferGeometry {
  const shape = new BufferGeometry();
  shape.setAttribute("position", new BufferAttribute(position, 3));
  shape.setAttribute("normal", new BufferAttribute(normal, 4, true));
  shape.setAttribute("aLook", new BufferAttribute(look, 4, true));
  shape.setAttribute("aWall", new BufferAttribute(wall, 4));
  const short = position.length / 3 < 65_536;
  shape.setIndex(new BufferAttribute(short ? Uint16Array.from(index) : index, 1));
  shape.computeBoundingSphere();
  return shape;
}
