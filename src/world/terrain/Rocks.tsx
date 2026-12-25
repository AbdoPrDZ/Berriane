import { useMemo } from "react";
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  IcosahedronGeometry,
  LinearSRGBColorSpace,
  InstancedMesh,
  Matrix4,
  Quaternion,
  Vector3,
} from "three";
import { chanceOf } from "../../core/chance.ts";
import type { Ground } from "../../core/ground.ts";
import { placeRocks } from "../../core/rocks.ts";
import type { StreetFile } from "../../data/schemas.ts";
import { StreetMap } from "../../core/streets.ts";
import { LAYER } from "../materials/layers.ts";
import { solid } from "../materials/solid.ts";

/** A block of layered stone with broken edges. */
function stone(): BufferGeometry {
  const ball = new IcosahedronGeometry(1, 1);
  const at = ball.getAttribute("position");
  const p = new Vector3();
  for (let i = 0; i < at.count; i++) {
    p.fromBufferAttribute(at, i);
    // Pushed towards a box, then cut a little differently on each side.
    const most = Math.max(Math.abs(p.x), Math.abs(p.y), Math.abs(p.z));
    p.multiplyScalar(0.62 / most + 0.38);
    const chance = chanceOf(
      Math.round(p.x * 50) * 7919 + Math.round(p.y * 50) * 104729 + Math.round(p.z * 50) * 1299709,
    );
    p.multiplyScalar(0.86 + chance() * 0.26);
    at.setXYZ(i, p.x, p.y, p.z);
  }
  ball.computeVertexNormals();
  const count = at.count;
  const shape = new BufferGeometry();
  shape.setAttribute("position", at);
  shape.setAttribute("normal", ball.getAttribute("normal"));
  const colour = new Color().setStyle("#b3977c", LinearSRGBColorSpace);
  const look = new Uint8Array(count * 4);
  for (let i = 0; i < count; i++)
    look.set([colour.r * 255, colour.g * 255, colour.b * 255, LAYER.rock], i * 4);
  shape.setAttribute("aLook", new BufferAttribute(look, 4, true));
  shape.setAttribute("aWall", new BufferAttribute(new Int16Array(count * 4), 4));
  return shape;
}

export function Rocks({ ground, streets }: { ground: Ground; streets: StreetFile }) {
  const mesh = useMemo(() => {
    const map = new StreetMap(streets.streets);
    const rocks = placeRocks(
      streets.open.filter(({ kind }) => kind === "rock"),
      ground,
      (p) => map.clear(p, 6) > 1.4,
    );
    const mesh = new InstancedMesh(stone(), solid(), rocks.length);
    const matrix = new Matrix4();
    const turned = new Quaternion();
    const up = new Vector3(0, 1, 0);
    rocks.forEach(({ x, y, z, size, turn }, i) =>
      mesh.setMatrixAt(
        i,
        matrix.compose(
          new Vector3(x, y, z),
          turned.setFromAxisAngle(up, turn),
          new Vector3(...size),
        ),
      ),
    );
    mesh.computeBoundingSphere();
    return mesh;
  }, [ground, streets]);
  return <primitive object={mesh} />;
}
