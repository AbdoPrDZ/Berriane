import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useState } from "react";
import { Mesh } from "three";
import { inBackground } from "../../data/background.ts";
import { FILES } from "../../data/load.ts";
import { THROWS } from "../../lighting/layers.ts";
import { shadeChanged } from "../../lighting/NearShade.tsx";
import { detail } from "../detail.ts";
import { extentOf, hidden, showIf } from "../hidden.ts";
import { nearFirst } from "../order.ts";
import { solid } from "../materials/solid.ts";
import { geometryOf } from "../shapes/geometry.ts";
import { Writings } from "../signs/Writings.tsx";
import type { Drawn } from "./draw.ts";

/** Metres from its edge up to which a landmark is drawn in the finest and in the middle form. */
const NEAR = [75, 380] as const;

/** The landmarks. Which of its three forms each one shows depends on how far away it is. */
export function Landmarks({ only }: { only?: string | undefined }) {
  const [drawn, setDrawn] = useState<Drawn[]>([]);
  const [failed, setFailed] = useState<Error>();
  const redraw = useThree(({ invalidate }) => invalidate);
  useEffect(() => {
    let left = false;
    inBackground("landmarks", { files: FILES, only }).then(
      (made) => {
        if (left) return;
        setDrawn(made);
        shadeChanged();
        redraw();
      },
      (error: unknown) => setFailed(error instanceof Error ? error : new Error(String(error))),
    );
    return () => {
      left = true;
    };
  }, [redraw, only]);
  const boards = useMemo(() => drawn.flatMap((one) => one.boards ?? []), [drawn]);
  if (failed) throw failed;
  return (
    <>
      {drawn.map((one) => (
        <Landmark key={one.id} {...one} />
      ))}
      <Writings boards={boards} />
    </>
  );
}

function Landmark({ id, shapes, middle, reach }: Drawn) {
  const forms = useMemo(
    () =>
      shapes.map((shape) => {
        const mesh = new Mesh(geometryOf(shape), solid());
        mesh.matrixAutoUpdate = false;
        mesh.name = id;
        mesh.layers.enable(THROWS);
        return mesh;
      }),
    [id, shapes],
  );
  const extent = useMemo(() => extentOf(forms[0]!.geometry), [forms]);
  useEffect(() => () => forms.forEach(({ geometry }) => geometry.dispose()), [forms]);
  useFrame(({ camera }) => {
    const { x, y, z } = camera.position;
    const far = Math.hypot(x - middle[0], y - middle[1], z - middle[2]) - reach;
    const seen = !hidden.hides(extent);
    const chosen = far < NEAR[0] * detail.reach ? 0 : far < NEAR[1] * detail.reach ? 1 : 2;
    forms.forEach((form, i) => {
      form.visible = i === chosen;
      showIf(form, seen);
      form.renderOrder = nearFirst(far);
    });
  });
  return forms.map((form) => <primitive key={form.uuid} object={form} />);
}
