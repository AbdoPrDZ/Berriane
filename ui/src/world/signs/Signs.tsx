import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import { Mesh } from "three";
import type { Ground } from "../../core/ground.ts";
import type { Landmark } from "../../data/schemas.ts";
import { THROWS } from "../../lighting/layers.ts";
import { shadeChanged } from "../../lighting/NearShade.tsx";
import { usePage } from "../../store/page.ts";
import { solid } from "../materials/solid.ts";
import { ORDER } from "../order.ts";
import { geometryOf } from "../shapes/geometry.ts";
import { drawStands, standsOf } from "./stands.ts";
import { Writings } from "./Writings.tsx";

const NONE: Landmark[] = [];
/** Metres from which the posts cannot be made out any more. */
const SEEN = 260;

/** Boards that stand on their own posts. Those of this project come as soon as the page knows the landmarks. */
export function Signs({ ground }: { ground: Ground }) {
  const landmarks = usePage((page) => page.facts?.landmarks ?? NONE);
  const redraw = useThree(({ invalidate }) => invalidate);
  const { boards, mesh, stands } = useMemo(() => {
    const stands = standsOf(landmarks);
    const { shape, boards } = drawStands(stands, ground);
    const mesh = new Mesh(geometryOf(shape), solid());
    mesh.matrixAutoUpdate = false;
    mesh.layers.enable(THROWS);
    mesh.renderOrder = ORDER.gardens;
    mesh.name = "signs";
    return { boards, mesh, stands };
  }, [landmarks, ground]);
  useEffect(() => {
    shadeChanged();
    redraw();
    return () => mesh.geometry.dispose();
  }, [mesh, redraw]);
  useFrame(({ camera }) => {
    const { x, z } = camera.position;
    mesh.visible = stands.some(({ at }) => Math.hypot(at[0] - x, at[1] - z) < SEEN);
  });
  return (
    <>
      <primitive object={mesh} />
      <Writings boards={boards} />
    </>
  );
}
