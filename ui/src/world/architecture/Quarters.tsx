import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useState } from "react";
import { BatchedMesh, Group, Mesh, Sphere, Vector3 } from "three";
import type { Extent } from "../../core/horizon.ts";
import { inBackground } from "../../data/background.ts";
import { FILES } from "../../data/load.ts";
import { THROWS } from "../../lighting/layers.ts";
import { beforeShade, shadeChanged } from "../../lighting/NearShade.tsx";
import { hidden, showIf } from "../hidden.ts";
import { cut } from "../given/replaced.ts";
import { solid } from "../materials/solid.ts";
import { detail } from "../detail.ts";
import { nearFirst } from "../order.ts";
import { geometryOf } from "../shapes/geometry.ts";
import { FINE, GONE, type TownTile } from "./town/tiles.ts";

/** The town comes in so many parts, the one next to the ksar first. */
const PARTS = 4;

/** The houses outside the ksar. */
export function Quarters() {
  const [parts, setParts] = useState<Part[]>([]);
  const [failed, setFailed] = useState<Error>();
  const redraw = useThree(({ invalidate }) => invalidate);
  useEffect(() => {
    let left = false;
    const made: Part[] = [];
    void (async () => {
      for (let part = 0; part < PARTS && !left; part++) {
        const tiles = await inBackground("quarters", { files: FILES, part, parts: PARTS });
        if (left) return;
        made.push(new Part(tiles, part, redraw));
        setParts([...made]);
        shadeChanged();
        redraw();
      }
    })().catch((error: unknown) =>
      setFailed(error instanceof Error ? error : new Error(String(error))),
    );
    return () => {
      left = true;
      for (const one of made) one.dispose();
      setParts([]);
    };
  }, [redraw]);
  if (failed) throw failed;
  return parts.map((part) => <Drawn key={part.group.uuid} part={part} />);
}

function Drawn({ part }: { part: Part }) {
  const place = useMemo(() => new Vector3(NaN), []);
  // A house that is hidden can still throw a shade on what is seen.
  useEffect(() => beforeShade(() => part.showAll()), [part]);
  useFrame(({ camera }) => {
    if (!(place.distanceTo(camera.position) < 3)) {
      place.copy(camera.position);
      part.approach(place);
    }
    part.show();
  });
  return <primitive object={part.group} />;
}

interface Tile {
  key: string;
  extent: Extent;
  low: number;
  fronts: boolean;
  /** The fine form, while somebody is near. */
  fine?: Mesh | undefined;
  /** Ends watching which houses of the fine form are gone. */
  stop?: () => void;
  wanted: boolean;
}

/** Many tiles whose simple forms are one drawing. The fine forms near the visitor take the place of theirs. */
class Part {
  readonly group = new Group();
  private readonly tiles: Tile[];
  private readonly simple: BatchedMesh;
  private readonly stops: (() => void)[] = [];
  /** For which answers of `hidden` the tiles were chosen last. */
  private turn = -1;
  private readonly redraw: () => void;

  constructor(tiles: TownTile[], part: number, redraw: () => void) {
    this.redraw = redraw;
    this.tiles = tiles.map(({ key, extent, low, fronts }) => ({
      key,
      extent,
      low,
      fronts,
      wanted: false,
    }));
    const sum = (count: (tile: TownTile) => number) =>
      tiles.reduce((all, tile) => all + count(tile), 0);
    const mesh = (this.simple = new BatchedMesh(
      tiles.length,
      sum(({ shape }) => shape.position.length / 3),
      sum(({ shape }) => shape.index.length),
      solid(true),
    ));
    for (const { shape, extent, low } of tiles) {
      const geometry = geometryOf(shape);
      const { x0, x1, z0, z1, top } = extent;
      const middle = new Vector3((x0 + x1) / 2, (low + top) / 2, (z0 + z1) / 2);
      geometry.boundingSphere = new Sphere(middle, middle.distanceTo(new Vector3(x0, low, z0)));
      // The numbers of the tiles in the drawing are their places in the list.
      const id = mesh.addGeometry(geometry);
      mesh.addInstance(id);
      const { start } = mesh.getGeometryRangeAt(id);
      this.stops.push(cut(mesh.geometry.index!, shape, "outside", start));
      geometry.dispose();
    }
    mesh.matrixAutoUpdate = false;
    // What lies outside the picture is left out tile by tile.
    mesh.frustumCulled = false;
    mesh.layers.enable(THROWS);
    mesh.renderOrder = nearFirst(400 + part);
    mesh.name = "quarters";
    this.group.add(mesh);
  }

  /** Orders the fine forms around a place, and throws those away that lie behind. */
  approach({ x, y, z }: Vector3) {
    for (const tile of this.tiles) {
      if (!tile.fronts) continue;
      const { x0, x1, z0, z1, top } = tile.extent;
      const away = Math.hypot(
        Math.max(x0 - x, 0, x - x1),
        Math.max(y - top, 0),
        Math.max(z0 - z, 0, z - z1),
      );
      if (away < FINE * detail.reach && !tile.wanted) {
        tile.wanted = true;
        this.order(tile);
      } else if (away > GONE * detail.reach && tile.wanted) {
        tile.wanted = false;
        this.forget(tile);
      }
      if (tile.fine) tile.fine.renderOrder = nearFirst(away);
    }
  }

  private order(tile: Tile) {
    inBackground("fronts", { files: FILES, key: tile.key }).then(
      (shape) => {
        if (!tile.wanted || tile.fine) return;
        const mesh = new Mesh(geometryOf(shape), solid());
        mesh.matrixAutoUpdate = false;
        mesh.layers.enable(THROWS);
        mesh.name = "fronts";
        tile.fine = mesh;
        tile.stop = cut(mesh.geometry.index!, shape, "outside");
        this.group.add(mesh);
        this.changed();
      },
      // The simple form stays.
      (error: unknown) => console.warn(error),
    );
  }

  private forget(tile: Tile) {
    if (!tile.fine) return;
    this.group.remove(tile.fine);
    tile.stop?.();
    tile.fine.geometry.dispose();
    tile.fine = undefined;
    this.changed();
  }

  private changed() {
    this.turn = -1;
    shadeChanged();
    this.redraw();
  }

  /** Leaves out what is hidden. */
  show() {
    if (this.turn === hidden.turn) return;
    this.turn = hidden.turn;
    this.tiles.forEach(({ extent, fine }, i) => {
      const seen = !hidden.hides(extent);
      this.simple.setVisibleAt(i, seen && !fine);
      if (fine) showIf(fine, seen);
    });
  }

  /** Shows everything to the sun. */
  showAll() {
    this.tiles.forEach(({ fine }, i) => this.simple.setVisibleAt(i, !fine));
    this.turn = -1;
  }

  dispose() {
    for (const stop of this.stops) stop();
    for (const tile of this.tiles) {
      tile.wanted = false;
      tile.stop?.();
      tile.fine?.geometry.dispose();
    }
    this.simple.dispose();
  }
}
