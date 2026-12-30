// Reads the triangles of a model that passed `checkModel`, in the form of the town. Without Three.js, so the server can do it.

import { ShapeMaker, type GivenSurface, type Shape } from "../core/given.ts";
import { matrixOf, readGltf, SAME, surfaceOf, times, type Gltf, type Matrix } from "./glb.ts";

/** Bytes of a number, and how it is read. */
const NUMBERS: Record<number, [number, (view: DataView, at: number) => number]> = {
  5121: [1, (view, at) => view.getUint8(at)],
  5123: [2, (view, at) => view.getUint16(at, true)],
  5125: [4, (view, at) => view.getUint32(at, true)],
  5126: [4, (view, at) => view.getFloat32(at, true)],
};
const WIDTHS: Record<string, number> = { SCALAR: 1, VEC3: 3 };

/** The file holds light, the town wants colours as on the screen. */
const onScreen = (v: number) => {
  const light = Math.min(1, Math.max(0, v));
  return light < 0.0031308 ? light * 12.92 : 1.055 * light ** (1 / 2.4) - 0.055;
};

/** Throws when the file promises what it does not hold. `near` names parts that are drawn only from close by. */
export function readShape(file: Uint8Array, near: readonly string[] = []): Shape {
  const gltf = readGltf(file);
  if (typeof gltf === "string") throw new Error(gltf);
  const numbersOf = readerOf(file, gltf);
  const { nodes = [], meshes = [], materials = [] } = gltf;

  const surfaces: GivenSurface[] = [];
  const known = new Map<string, number>();
  const paintOf = (index = -1) => {
    const { name = "", pbrMetallicRoughness } = materials[index] ?? {};
    const layer = surfaceOf(name) ?? "render";
    const factor = pbrMetallicRoughness?.baseColorFactor ?? [1, 1, 1];
    const colour = [0, 1, 2].map(
      (k) => Math.round(onScreen(Number(factor[k] ?? 1)) * 255) / 255,
    ) as GivenSurface["colour"];
    const key = `${layer} ${colour.join()}`;
    const old = known.get(key);
    if (old !== undefined) return old;
    // A number of one byte.
    if (surfaces.length > 255) throw new Error("too many surfaces");
    known.set(key, surfaces.push({ layer, colour }) - 1);
    return surfaces.length - 1;
  };

  interface Piece {
    /** Three places in metres, and their normals if the file has some. */
    corners: [place: number[], normal: number[] | undefined][];
    paint: number;
    isNear: boolean;
  }
  const pieces: Piece[] = [];
  const unused = new Set(near);
  let reach = 0;
  const walk = (index: number, above: Matrix, isNear: boolean, depth: number) => {
    const node = nodes[index];
    if (!node || depth > 40) throw new Error("broken tree");
    const here = times(above, matrixOf(node));
    const nearHere = isNear || near.includes(node.name ?? "");
    unused.delete(node.name ?? "");
    const move = moverOf(here);
    for (const { attributes, indices, mode = 4, material } of meshes[node.mesh ?? -1]?.primitives ??
      []) {
      if (mode < 4) continue;
      const places = numbersOf(attributes?.POSITION, 3);
      const normals =
        attributes?.NORMAL === undefined ? undefined : numbersOf(attributes.NORMAL, 3);
      const list =
        indices === undefined
          ? Array.from({ length: places.length / 3 }, (_, i) => i)
          : numbersOf(indices, 1);
      const paint = paintOf(material);
      for (const three of trianglesOf(list, mode)) {
        // A model that is mirrored has its triangles the wrong way round.
        const order = move.isMirrored ? [three[0], three[2], three[1]] : three;
        const corners = order.map((i): Piece["corners"][number] => {
          const place = move.place(places, i * 3);
          for (const v of place) {
            if (!Number.isFinite(v)) throw new Error("no place");
            reach = Math.max(reach, Math.abs(v));
          }
          return [place, normals && move.normal(normals, i * 3)];
        });
        pieces.push({ corners, paint, isNear: nearHere });
      }
    }
    for (const child of node.children ?? []) walk(child, here, nearHere, depth + 1);
  };
  for (const root of gltf.scenes?.[gltf.scene ?? 0]?.nodes ?? []) walk(root, SAME, false, 0);
  if (unused.size > 0) throw new Error(`The model has no part ${[...unused].join(", ")}`);

  const step = reach < 32.7 ? 0.001 : 0.01;
  if (reach / step > 32_767) throw new Error("too wide");
  const maker = new ShapeMaker();
  const lists: { always: number[]; near: number[] } = { always: [], near: [] };
  for (const { corners, paint, isNear } of pieces) {
    const flat = facing(corners.map(([place]) => place));
    const made = maker.triangle(
      corners.map(([place, normal]) => [
        place.map((v) => Math.round(v / step)),
        (normal ?? flat).map((v) => Math.round(v * 127)),
      ]),
      paint,
    );
    if (made) for (const one of made) lists[isNear ? "near" : "always"].push(one);
  }
  return maker.finish({ surfaces, step }, lists.always, lists.near);
}

/** Reads lists of numbers out of the second part of the file. */
function readerOf(file: Uint8Array, { accessors = [], bufferViews = [] }: Gltf) {
  const whole = new DataView(file.buffer, file.byteOffset, file.byteLength);
  const start = 20 + whole.getUint32(12, true) + 8;
  if (start > file.byteLength) throw new Error("no numbers");
  const view = new DataView(file.buffer, file.byteOffset + start, file.byteLength - start);
  return (index: number | undefined, width: number): number[] => {
    const list = accessors[index ?? -1];
    const from = bufferViews[list?.bufferView ?? -1];
    const [size, read] = NUMBERS[list?.componentType ?? 0] ?? [];
    if (!list || !from || !size || !read || list.sparse || WIDTHS[list.type ?? ""] !== width)
      throw new Error("a list that cannot be read");
    const stride = from.byteStride ?? size * width;
    const first = (from.byteOffset ?? 0) + (list.byteOffset ?? 0);
    const count = list.count ?? 0;
    return Array.from({ length: count * width }, (_, i) =>
      // Behind the end of the file this throws.
      read(view, first + Math.floor(i / width) * stride + (i % width) * size),
    );
  };
}

function* trianglesOf(list: readonly number[], mode: number): Generator<[number, number, number]> {
  if (mode === 4)
    for (let i = 0; i + 2 < list.length; i += 3) yield [list[i]!, list[i + 1]!, list[i + 2]!];
  // A strip, whose every second triangle runs the other way round, and a fan.
  else if (mode === 5)
    for (let i = 0; i + 2 < list.length; i++)
      yield i % 2 ? [list[i + 1]!, list[i]!, list[i + 2]!] : [list[i]!, list[i + 1]!, list[i + 2]!];
  else for (let i = 1; i + 1 < list.length; i++) yield [list[0]!, list[i]!, list[i + 1]!];
}

function moverOf(m: Matrix) {
  const at = (row: number, column: number) => m[column * 4 + row]!;
  // What turns the normals. With a scale that differs from side to side it is another table than that of the places.
  const turn = [0, 1, 2].map((row) =>
    [0, 1, 2].map((column) => {
      const [r, s] = [(row + 1) % 3, (row + 2) % 3];
      const [c, d] = [(column + 1) % 3, (column + 2) % 3];
      return at(r, c) * at(s, d) - at(r, d) * at(s, c);
    }),
  );
  const size = [0, 1, 2].reduce((sum, k) => sum + at(0, k) * turn[0]![k]!, 0);
  const sign = size < 0 ? -1 : 1;
  return {
    isMirrored: size < 0,
    place: (list: readonly number[], i: number) =>
      [0, 1, 2].map(
        (row) =>
          at(row, 0) * list[i]! +
          at(row, 1) * list[i + 1]! +
          at(row, 2) * list[i + 2]! +
          at(row, 3),
      ),
    /** Nothing for a normal without a length. */
    normal: (list: readonly number[], i: number) => {
      const n = turn.map(
        (row) => sign * (row[0]! * list[i]! + row[1]! * list[i + 1]! + row[2]! * list[i + 2]!),
      );
      const long = Math.hypot(...n);
      return long > 0 ? n.map((v) => v / long) : undefined;
    },
  };
}

/** The direction a triangle looks. */
function facing([a, b, c]: number[][]): number[] {
  const [u, v] = [b!, c!].map((p) => p.map((value, k) => value - a![k]!)) as [number[], number[]];
  const n = [0, 1, 2].map((k) => {
    const [i, j] = [(k + 1) % 3, (k + 2) % 3];
    return u[i]! * v[j]! - u[j]! * v[i]!;
  });
  const long = Math.hypot(...n) || 1;
  return n.map((value) => value / long);
}
