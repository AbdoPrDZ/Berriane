import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useState } from "react";
import { Mesh } from "three";
import type { Ground } from "../../core/ground.ts";
import { inBackground } from "../../data/background.ts";
import { FILES, loadGrove } from "../../data/load.ts";
import { THROWS } from "../../lighting/layers.ts";
import { beforeShade, shadeChanged } from "../../lighting/NearShade.tsx";
import { useSettings } from "../../store/settings.ts";
import { extentOf, hidden, showIf } from "../hidden.ts";
import { ORDER } from "../order.ts";
import { solid } from "../materials/solid.ts";
import { geometryOf } from "../shapes/geometry.ts";
import { SEEN } from "./gardens.ts";
import { GroveMeshes, type Standing } from "./grove-meshes.ts";

export function Grove({ ground }: { ground: Ground }) {
  const [plants, setPlants] = useState<Standing[]>();
  const redraw = useThree(({ invalidate }) => invalidate);
  useEffect(() => {
    let left = false;
    loadGrove().then(
      ({ plants }) => {
        if (left) return;
        setPlants(plants.map((one) => ({ ...one, foot: ground.at(...one.at) - 0.05 })));
        redraw();
      },
      // The town can be visited without its grove.
      (error: unknown) => console.warn(error),
    );
    return () => {
      left = true;
    };
  }, [ground, redraw]);
  return (
    <>
      {plants && <Plants plants={plants} />}
      <Gardens />
    </>
  );
}

/** Garden walls and wells. */
function Gardens() {
  const [tiles, setTiles] = useState<Mesh[]>([]);
  const redraw = useThree(({ invalidate }) => invalidate);
  useEffect(() => {
    let left = false;
    let made: Mesh[] = [];
    inBackground("gardens", FILES).then(
      (drawn) => {
        if (left) return;
        made = drawn.map(({ shape }) => {
          const mesh = new Mesh(geometryOf(shape), solid());
          mesh.matrixAutoUpdate = false;
          mesh.layers.enable(THROWS);
          mesh.renderOrder = ORDER.gardens;
          return mesh;
        });
        setTiles(made);
        shadeChanged();
        redraw();
      },
      (error: unknown) => console.warn(error),
    );
    return () => {
      left = true;
      for (const { geometry } of made) geometry.dispose();
    };
  }, [redraw]);
  useFrame(({ camera }) => {
    for (const mesh of tiles) {
      const { center, radius } = mesh.geometry.boundingSphere!;
      mesh.visible = center.distanceTo(camera.position) - radius < SEEN;
      showIf(mesh, !hidden.hides(extentOf(mesh.geometry)));
    }
  });
  return tiles.map((mesh) => <primitive key={mesh.uuid} object={mesh} />);
}

function Plants({ plants }: { plants: Standing[] }) {
  const gl = useThree((three) => three.gl);
  const redraw = useThree(({ invalidate }) => invalidate);
  const level = useSettings((settings) => settings.level);
  const grove = useMemo(() => new GroveMeshes(plants), [plants]);
  useEffect(() => {
    grove.paint(gl);
    shadeChanged();
    redraw();
    const forget = beforeShade((x, z, reach) => grove.throwFrom(x, z, reach));
    return () => {
      forget();
      grove.dispose();
    };
  }, [grove, gl, redraw]);
  useFrame(({ camera }) => {
    grove.choose(camera.matrixWorld, camera.projectionMatrix, level);
  });
  return <primitive object={grove.group} />;
}
