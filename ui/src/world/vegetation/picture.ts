// The picture that stands for plants far away: each kind seen from four heights.

import {
  BufferAttribute,
  BufferGeometry,
  Color,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  OrthographicCamera,
  Scene,
  WebGLRenderTarget,
  type Texture,
  type WebGLRenderer,
} from "three";
import type { Leaves } from "./leaves.ts";
import { REACH } from "./leaves.ts";
import { COLUMNS, pictureMaterial, VIEWS } from "./plant-program.ts";

const SIDE = 128;

export function geometryOfLeaves({ position, normal, tint, twig }: Leaves): BufferGeometry {
  const shape = new BufferGeometry();
  shape.setAttribute("position", new BufferAttribute(position, 3));
  shape.setAttribute("normal", new BufferAttribute(normal, 3));
  shape.setAttribute("aTint", new BufferAttribute(tint, 4, true));
  if (twig) shape.setAttribute("aTwig", new BufferAttribute(twig, 2));
  return shape;
}

export function pictureOf(gl: WebGLRenderer, kinds: BufferGeometry[]): Texture {
  const target = new WebGLRenderTarget(SIDE * COLUMNS, SIDE * VIEWS.length, {
    samples: 4,
    generateMipmaps: true,
    minFilter: LinearMipmapLinearFilter,
    magFilter: LinearFilter,
  });
  const scene = new Scene();
  const paints = [pictureMaterial(), pictureMaterial(true)] as const;
  const mesh = new Mesh(kinds[0], paints[0]);
  mesh.frustumCulled = false;
  scene.add(mesh);
  const before = {
    target: gl.getRenderTarget(),
    colour: gl.getClearColor(new Color()),
    alpha: gl.getClearAlpha(),
    auto: gl.autoClear,
  };
  gl.setClearColor(0x000000, 0);
  gl.setRenderTarget(target);
  gl.clear();
  gl.autoClear = false;
  kinds.forEach((shape, column) => {
    const isPalm = column < 6;
    // Palms are drawn around their heart, trees stand on their foot and are one metre high.
    const size = isPalm ? REACH : 0.56;
    const middle = isPalm ? 0 : 0.5;
    mesh.geometry = shape;
    mesh.material = paints[isPalm ? 0 : 1];
    VIEWS.forEach((view, row) => {
      const climb = (view * Math.PI) / 180;
      const camera = new OrthographicCamera(-size, size, size, -size, 0, size * 8);
      camera.position.set(0, middle + Math.sin(climb) * size * 4, Math.cos(climb) * size * 4);
      camera.lookAt(0, middle, 0);
      target.viewport.set(column * SIDE, row * SIDE, SIDE, SIDE);
      target.scissor.set(column * SIDE, row * SIDE, SIDE, SIDE);
      target.scissorTest = true;
      gl.setRenderTarget(target);
      gl.render(scene, camera);
    });
  });
  target.scissorTest = false;
  target.viewport.set(0, 0, target.width, target.height);
  gl.setRenderTarget(before.target);
  gl.setClearColor(before.colour, before.alpha);
  gl.autoClear = before.auto;
  for (const paint of paints) paint.dispose();
  return target.texture;
}
