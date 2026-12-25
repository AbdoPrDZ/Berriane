import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useRef, useState } from "react";
import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Mesh,
  Vector3,
  type ShaderMaterial,
} from "three";
import { ORDER } from "../order.ts";
import { pointOn, WHOLE, type Board } from "./board.ts";
import { writeBoards, type Part } from "./page.ts";
import { writing } from "./writing.ts";

/** Metres from which nobody can read them any more. */
const SEEN = 170;

function shapeOf(boards: readonly Board[], parts: readonly Part[]) {
  const [place, turn, page, index]: number[][] = [[], [], [], []];
  boards.forEach((board, i) => {
    const part = parts[i]!;
    const [a, b, c] = board.corners.map((corner) => new Vector3(...corner)) as [
      Vector3,
      Vector3,
      Vector3,
    ];
    const n = b.sub(a).cross(c.sub(a)).normalize();
    const outline = board.outline ?? WHOLE;
    const first = place!.length / 3;
    for (const [x, y] of outline) {
      place!.push(...pointOn(board, x, y));
      turn!.push(n.x, n.y, n.z);
      page!.push(part.x + x * part.wide, part.y + y * part.high);
    }
    for (let k = 1; k + 1 < outline.length; k++) index!.push(first, first + k, first + k + 1);
  });
  const shape = new BufferGeometry();
  shape.setAttribute("position", new BufferAttribute(new Float32Array(place!), 3));
  shape.setAttribute("normal", new BufferAttribute(new Float32Array(turn!), 3));
  shape.setAttribute("aPage", new BufferAttribute(new Float32Array(page!), 2));
  shape.setIndex(index!);
  shape.computeBoundingSphere();
  return shape;
}

/** The writing on boards. All of them share one picture. */
export function Writings({ boards }: { boards: readonly Board[] }) {
  const { gl, invalidate } = useThree();
  const [mesh, setMesh] = useState<Mesh>();
  const middles = useRef<Vector3[]>([]);

  useEffect(() => {
    if (!boards.length) return;
    let gone = false;
    let made: Mesh<BufferGeometry, ShaderMaterial> | undefined;
    let pages: CanvasTexture | undefined;
    const make = async () => {
      const { canvas, parts } = await writeBoards(boards);
      if (gone) return;
      pages = new CanvasTexture(canvas);
      pages.anisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy());
      made = new Mesh(shapeOf(boards, parts), writing(pages));
      made.matrixAutoUpdate = false;
      made.renderOrder = ORDER.gardens;
      made.name = "writing";
      middles.current = boards.map((board) => new Vector3(...pointOn(board, 0.5, 0.5)));
      setMesh(made);
      invalidate();
    };
    // Without the writing there are still the boards.
    make().catch((error: unknown) => console.warn(error));
    return () => {
      gone = true;
      made?.geometry.dispose();
      made?.material.dispose();
      pages?.dispose();
    };
  }, [boards, gl, invalidate]);

  useFrame((state) => {
    if (!mesh) return;
    const { position } = state.camera;
    mesh.visible = middles.current.some((middle) => middle.distanceTo(position) < SEEN);
  });
  return mesh ? <primitive object={mesh} /> : null;
}
