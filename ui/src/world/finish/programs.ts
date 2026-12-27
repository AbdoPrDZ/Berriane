// Everything the graphics card has to translate, so it can do so at the start and not when something first comes into view.

import {
  BatchedMesh,
  BufferAttribute,
  BufferGeometry,
  Group,
  InstancedMesh,
  Mesh,
  Texture,
  type Material,
} from "three";
import { shade } from "../materials/shade.ts";
import { solid } from "../materials/solid.ts";
import { writing } from "../signs/writing.ts";
import { farMaterial, leafMaterial, pictureMaterial } from "../vegetation/plant-program.ts";

/**
 * One invisible thing for each kind of surface that arrives later than the first picture. A surface is translated again for
 * things drawn many times at once, and for shapes that know which way they face, so the samples must match the real things.
 */
export function samples(): Group {
  const bare = new BufferGeometry();
  bare.setAttribute("position", new BufferAttribute(new Float32Array(9), 3));
  const shape = bare.clone();
  shape.setAttribute("normal", new BufferAttribute(new Float32Array(9), 3));
  const batch = (material: Material) => {
    const mesh = new BatchedMesh(1, 3, 0, material);
    mesh.addGeometry(shape);
    return mesh;
  };
  const group = new Group();
  group.add(
    new Mesh(shape, solid()),
    new InstancedMesh(shape, solid(), 1),
    new Mesh(shape, solid(true)),
    batch(solid(true)),
    // Crowns and trunks have different programs.
    new InstancedMesh(shape, leafMaterial(4), 1),
    new InstancedMesh(shape, leafMaterial(1), 1),
    // Trees with broad leaves have their own.
    new InstancedMesh(shape, leafMaterial(2.4, true), 1),
    new Mesh(bare, farMaterial(new Texture(), { value: 0 })),
    new Mesh(shape, pictureMaterial()),
    new Mesh(shape, pictureMaterial(true)),
    new Mesh(shape, shade()),
    new InstancedMesh(shape, shade(), 1),
    batch(shade()),
    new Mesh(shape, writing(new Texture())),
  );
  return group;
}
