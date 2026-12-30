// Buildings whose shape somebody gave, as the application gets them. `scripts/given.ts` makes them from the files in `data/given/`.

import { pack, unpack } from "./pack.ts";
import type { Point } from "./shapes.ts";

export interface GivenSurface {
  /** From 0 to 1, as on the screen. */
  colour: [number, number, number];
  /** The name of a surface of the town, see world/materials/layers.ts. */
  layer: string;
}

export interface Given {
  id: string;
  /** Inside the house whose place it takes. The model stands on the ground here. */
  at: Point;
  surfaces: GivenSurface[];
  /** Corners in millimetres from that place: east, up, south. */
  places: Int16Array;
  /** From -127 to 127, three for each corner. */
  normals: Int8Array;
  /** The number of a surface, for each corner. */
  surface: Uint8Array;
  index: Uint16Array;
  /** How many numbers of `index` are drawn from everywhere. The small things behind them are only drawn from close by. */
  always: number;
}

export function packGiven(models: readonly Given[]): Uint8Array {
  return pack(
    models.map(({ id, at, surfaces, always }) => ({ id, at, surfaces, always })),
    Object.fromEntries<Uint8Array | Int16Array | Uint16Array>(
      models.flatMap(({ places, normals, surface, index }, i) => [
        [`places${i}`, places],
        [`normals${i}`, new Uint8Array(normals.buffer, normals.byteOffset, normals.length)],
        [`surface${i}`, surface],
        [`index${i}`, index],
      ]),
    ),
  );
}

export function readGiven(file: Uint8Array): Given[] {
  const { about, arrays } = unpack<Pick<Given, "id" | "at" | "surfaces" | "always">[]>(file);
  return about.map((one, i) => {
    const normals = arrays[`normals${i}`] as Uint8Array;
    return {
      ...one,
      places: arrays[`places${i}`] as Int16Array,
      normals: new Int8Array(normals.buffer, normals.byteOffset, normals.length),
      surface: arrays[`surface${i}`] as Uint8Array,
      index: arrays[`index${i}`] as Uint16Array,
    };
  });
}
