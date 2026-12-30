import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useState } from "react";
import { Mesh } from "three";
import { inBackground } from "../../data/background.ts";
import { FILES } from "../../data/load.ts";
import { THROWS } from "../../lighting/layers.ts";
import { shadeChanged } from "../../lighting/NearShade.tsx";
import { cut } from "../given/replaced.ts";
import { solid } from "../materials/solid.ts";
import type { Solid } from "../shapes/builder.ts";
import { detail } from "../detail.ts";
import { extentOf, hidden, showIf } from "../hidden.ts";
import { nearFirst } from "../order.ts";
import { geometryOf } from "../shapes/geometry.ts";
import { FAR, FINE, GONE, type Tile } from "./ksar/tiles.ts";

/** The houses of the ksar, drawn in tiles. Their shapes are made in the background. */
export function Houses() {
  const [tiles, setTiles] = useState<Tile[]>([]);
  const [failed, setFailed] = useState<Error>();
  const redraw = useThree(({ invalidate }) => invalidate);
  useEffect(() => {
    let left = false;
    inBackground("ksar", FILES).then(
      (made) => {
        if (left) return;
        setTiles(made);
        shadeChanged();
        redraw();
      },
      (error: unknown) => setFailed(error instanceof Error ? error : new Error(String(error))),
    );
    return () => {
      left = true;
    };
  }, [redraw]);
  if (failed) throw failed;
  return tiles.map((tile) => <Block key={tile.key} tile={tile} />);
}

function Block({ tile }: { tile: Tile }) {
  const redraw = useThree(({ invalidate }) => invalidate);
  const [middle, far] = useMemo(() => [meshOf(tile.middle), meshOf(tile.far)] as const, [tile]);
  const extent = useMemo(() => extentOf(middle.geometry), [middle]);
  const [fine, setFine] = useState<Mesh>();
  const [wanted, setWanted] = useState(false);
  useEffect(() => {
    const stops = [
      cut(middle.geometry.index!, tile.middle, "ksar"),
      cut(far.geometry.index!, tile.far, "ksar"),
    ];
    return () => {
      for (const stop of stops) stop();
      middle.geometry.dispose();
      far.geometry.dispose();
    };
  }, [middle, far, tile]);
  useEffect(() => {
    if (!wanted) return;
    let left = false;
    let made: Mesh | undefined;
    let stop = () => {};
    inBackground("tile", { files: FILES, key: tile.key }).then(
      (shape) => {
        if (left) return;
        setFine((made = meshOf(shape)));
        stop = cut(made.geometry.index!, shape, "ksar");
        shadeChanged();
        redraw();
      },
      // The coarser form stays.
      (error: unknown) => console.warn(error),
    );
    return () => {
      left = true;
      setFine(undefined);
      stop();
      made?.geometry.dispose();
    };
  }, [wanted, tile.key, redraw]);

  useFrame(({ camera }) => {
    const { x, y, z } = camera.position;
    const [mx, my, mz] = tile.at;
    const away = Math.hypot(Math.max(0, Math.hypot(x - mx, z - mz) - tile.reach), y - my);
    const { reach } = detail;
    if (away < FINE * reach && !wanted) setWanted(true);
    if (away > GONE * reach && wanted) setWanted(false);
    const near = fine !== undefined && away < GONE * reach;
    const seen = !hidden.hides(extent);
    if (fine) {
      fine.visible = near;
      showIf(fine, seen);
      fine.renderOrder = nearFirst(away);
    }
    middle.renderOrder = far.renderOrder = nearFirst(away);
    showIf(middle, seen);
    showIf(far, seen);
    middle.visible = !near && away < FAR * reach;
    far.visible = !near && away >= FAR * reach;
  });
  return (
    <>
      {fine && <primitive object={fine} />}
      <primitive object={middle} />
      <primitive object={far} />
    </>
  );
}

function meshOf(shape: Solid): Mesh {
  const mesh = new Mesh(geometryOf(shape), solid());
  mesh.matrixAutoUpdate = false;
  mesh.layers.enable(THROWS);
  return mesh;
}
