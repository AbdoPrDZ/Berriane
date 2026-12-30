// Buildings whose shape somebody gave, as the application gets them. `scripts/given.ts` makes them from the files in `data/given/`.

import { pack, unpack } from "./pack.ts";
import type { Point } from "./shapes.ts";

export interface GivenSurface {
  /** From 0 to 1, as on the screen. */
  colour: [number, number, number];
  /** The name of a surface of the town, see world/materials/layers.ts. */
  layer: string;
}

export interface Given extends Shape {
  id: string;
  /** Inside the house whose place it takes. The model stands on the ground here. */
  at: Point;
}

/** What a given building looks like, without its place. */
export interface Shape {
  surfaces: GivenSurface[];
  /** Metres in one step of `places`. Only a wide model needs steps larger than a millimetre. */
  step: number;
  /** Corners in these steps from that place: east, up, south. */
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
    models.map(({ id, at, surfaces, step, always }) => ({ id, at, surfaces, step, always })),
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
  const { about, arrays } =
    unpack<Pick<Given, "id" | "at" | "surfaces" | "step" | "always">[]>(file);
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

/** Metres from the ground at its place to its highest corner. */
export function heightOf({ places, step }: Shape): number {
  let high = 0;
  for (let i = 1; i < places.length; i += 3) high = Math.max(high, places[i]! * step);
  return high;
}

/** Puts corners together that are the same, and leaves out triangles that have become a line. */
export class ShapeMaker {
  private readonly places: number[] = [];
  private readonly normals: number[] = [];
  private readonly surface: number[] = [];
  private readonly corners = new Map<string, number>();

  /** Three corners, in whole steps and with whole normals. Gives their numbers, or nothing for a line. */
  triangle(
    corners: readonly (readonly [place: number[], normal: number[]])[],
    paint: number,
  ): number[] | undefined {
    const [a, b, c] = corners.map(([place]) => place) as [number[], number[], number[]];
    if (isSame(a, b) || isSame(b, c) || isSame(c, a)) return undefined;
    return corners.map(([place, normal]) => {
      const key = [...place, ...normal, paint].join();
      const known = this.corners.get(key);
      if (known !== undefined) return known;
      this.places.push(...place);
      this.normals.push(...normal);
      const made = this.surface.push(paint) - 1;
      this.corners.set(key, made);
      return made;
    });
  }

  finish(about: Pick<Shape, "surfaces" | "step">, always: number[], near: number[] = []): Shape {
    if (this.corners.size > 65_535) throw new Error("too many corners");
    return {
      ...about,
      places: Int16Array.from(this.places),
      normals: Int8Array.from(this.normals),
      surface: Uint8Array.from(this.surface),
      index: Uint16Array.from([...always, ...near]),
      always: always.length,
    };
  }
}
const isSame = (a: number[], b: number[]) => a[0] === b[0] && a[1] === b[1] && a[2] === b[2];
