import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useState } from "react";
import { Mesh } from "three";
import { inBackground } from "../../data/background.ts";
import { FILES } from "../../data/load.ts";
import { THROWS } from "../../lighting/layers.ts";
import { shadeChanged } from "../../lighting/NearShade.tsx";
import { extentOf, hidden, showIf } from "../hidden.ts";
import { solid } from "../materials/solid.ts";
import { ORDER } from "../order.ts";
import { geometryOf } from "../shapes/geometry.ts";
import { SEEN } from "./road.ts";

/** Kerbs, lamps and traffic islands along the main roads. */
export function Road() {
  const [parts, setParts] = useState<{ mesh: Mesh; seen: number }[]>([]);
  const redraw = useThree(({ invalidate }) => invalidate);
  useEffect(() => {
    let left = false;
    const made: { mesh: Mesh; seen: number }[] = [];
    inBackground("road", FILES).then(
      (tiles) => {
        if (left) return;
        for (const tile of tiles)
          for (const name of ["kerbs", "lamps"] as const) {
            if (!tile[name].index.length) continue;
            const mesh = new Mesh(geometryOf(tile[name]), solid());
            mesh.matrixAutoUpdate = false;
            mesh.layers.enable(THROWS);
            mesh.renderOrder = ORDER.gardens;
            mesh.name = name;
            made.push({ mesh, seen: SEEN[name] });
          }
        setParts(made);
        shadeChanged();
        redraw();
      },
      // The town can be visited without them.
      (error: unknown) => console.warn(error),
    );
    return () => {
      left = true;
      for (const { mesh } of made) mesh.geometry.dispose();
    };
  }, [redraw]);
  useFrame(({ camera }) => {
    for (const { mesh, seen } of parts) {
      const { center, radius } = mesh.geometry.boundingSphere!;
      mesh.visible = center.distanceTo(camera.position) - radius < seen;
      if (mesh.visible) showIf(mesh, !hidden.hides(extentOf(mesh.geometry)));
    }
  });
  return parts.map(({ mesh }) => <primitive key={mesh.uuid} object={mesh} />);
}
