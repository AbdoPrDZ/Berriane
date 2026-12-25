// Leaves out what lies behind houses. In a narrow street this is nearly the whole town.

import type { BufferGeometry, Object3D } from "three";
import type { Extent, Horizon } from "../core/horizon.ts";

export const hidden = {
  /** What is seen from the place of the camera, once the heights of the roofs are there. */
  horizon: undefined as Horizon | undefined,
  /** Counts up whenever the answers have changed. */
  turn: 0,
  hides: (extent: Extent): boolean => hidden.horizon?.hides(extent) ?? false,
};

/** The space a shape fills. */
export function extentOf(shape: BufferGeometry): Extent {
  if (!shape.boundingBox) shape.computeBoundingBox();
  const { min, max } = shape.boundingBox!;
  return { x0: min.x, z0: min.z, x1: max.x, z1: max.z, top: max.y };
}

/** Leaves a thing out of the picture. It still throws its shade. */
export const showIf = (thing: Object3D, seen: boolean) =>
  seen ? thing.layers.enable(0) : thing.layers.disable(0);
