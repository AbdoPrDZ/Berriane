// Checks a 3D model that somebody wants to give. The page does it before sending, and the server does it again. It reads only the
// description at the beginning of the file and draws nothing.

/** The surfaces a model may name: those of the town, see world/materials/layers.ts. */
export const SURFACES = [
  "render",
  "worn",
  "stone",
  "rock",
  "paving",
  "wood",
  "tiles",
  "metal",
  "glass",
] as const;

export const MODEL_LIMITS = {
  bytes: 10 * 1024 * 1024,
  triangles: 100_000,
  /** More than this is heavy for one building. */
  usual: 20_000,
  /** Metres. */
  long: 250,
  high: 80,
  short: 0.3,
  /** Metres that the middle may lie beside the origin. */
  beside: 40,
};

/** In English, because people give these sentences back to the AI that made the file. */
export interface Checked {
  /** It cannot be taken. */
  problems: string[];
  /** It can be taken, but somebody should look at this. */
  warnings: string[];
  /** Without it the file could not be read at all. */
  model?: {
    triangles: number;
    /** East to west, up, north to south, in metres. */
    size: [number, number, number];
    low: [number, number, number];
    surfaces: string[];
  };
}

export type Matrix = number[];
interface Node {
  name?: string;
  mesh?: number;
  children?: number[];
  matrix?: Matrix;
  translation?: number[];
  rotation?: number[];
  scale?: number[];
}
export interface Gltf {
  asset?: { version?: string };
  scene?: number;
  scenes?: { nodes?: number[] }[];
  nodes?: Node[];
  meshes?: {
    primitives?: {
      attributes?: Record<string, number>;
      indices?: number;
      mode?: number;
      material?: number;
    }[];
  }[];
  accessors?: {
    count?: number;
    min?: number[];
    max?: number[];
    bufferView?: number;
    byteOffset?: number;
    componentType?: number;
    type?: string;
    sparse?: unknown;
  }[];
  bufferViews?: { byteOffset?: number; byteLength?: number; byteStride?: number }[];
  materials?: { name?: string; pbrMetallicRoughness?: { baseColorFactor?: number[] } }[];
  buffers?: { uri?: string }[];
  images?: unknown[];
  animations?: unknown[];
  skins?: unknown[];
  extensionsRequired?: string[];
}

const ONLY = "Send one binary glTF 2.0 file (.glb).";

export function readGltf(file: Uint8Array): Gltf | string {
  const view = new DataView(file.buffer, file.byteOffset, file.byteLength);
  if (file.byteLength < 20 || view.getUint32(0, true) !== 0x46546c67)
    return `This is no GLB file. ${ONLY}`;
  if (view.getUint32(4, true) !== 2) return `Only glTF version 2 works. ${ONLY}`;
  const long = view.getUint32(12, true);
  if (
    view.getUint32(8, true) !== file.byteLength ||
    view.getUint32(16, true) !== 0x4e4f534a ||
    20 + long > file.byteLength
  )
    return `The file is broken or not complete. ${ONLY}`;
  try {
    const text = new TextDecoder("utf-8", { fatal: true }).decode(file.subarray(20, 20 + long));
    const gltf = JSON.parse(text) as unknown;
    if (typeof gltf === "object" && gltf !== null && !Array.isArray(gltf)) return gltf;
  } catch {
    // Said below.
  }
  return `The description inside the file cannot be read. ${ONLY}`;
}

const isNumbers = (value: unknown, count: number): value is number[] =>
  Array.isArray(value) && value.length === count && value.every((one) => Number.isFinite(one));

export const SAME: Matrix = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
export const times = (a: Matrix, b: Matrix): Matrix =>
  Array.from({ length: 16 }, (_, i) => {
    const [column, row] = [Math.floor(i / 4), i % 4];
    return [0, 1, 2, 3].reduce((sum, k) => sum + a[k * 4 + row]! * b[column * 4 + k]!, 0);
  });

export function matrixOf({ matrix, translation, rotation, scale }: Node): Matrix {
  if (isNumbers(matrix, 16)) return matrix;
  const [x, y, z] = isNumbers(translation, 3) ? translation : [0, 0, 0];
  const [a, b, c, d] = isNumbers(rotation, 4) ? rotation : [0, 0, 0, 1];
  const [u, v, w] = isNumbers(scale, 3) ? scale : [1, 1, 1];
  return [
    ...[1 - 2 * (b! * b! + c! * c!), 2 * (a! * b! + c! * d!), 2 * (a! * c! - b! * d!)].map(
      (one) => one * u!,
    ),
    0,
    ...[2 * (a! * b! - c! * d!), 1 - 2 * (a! * a! + c! * c!), 2 * (b! * c! + a! * d!)].map(
      (one) => one * v!,
    ),
    0,
    ...[2 * (a! * c! + b! * d!), 2 * (b! * c! - a! * d!), 1 - 2 * (a! * a! + b! * b!)].map(
      (one) => one * w!,
    ),
    0,
    x!,
    y!,
    z!,
    1,
  ];
}

const round = (value: number) => Math.round(value * 100) / 100;

export function checkModel(file: Uint8Array): Checked {
  const problems: string[] = [];
  const warnings: string[] = [];
  if (file.byteLength > MODEL_LIMITS.bytes)
    return { problems: ["The file is larger than 10 MB. Use fewer triangles."], warnings };
  const gltf = readGltf(file);
  if (typeof gltf === "string") return { problems: [gltf], warnings };
  try {
    return measured(gltf, problems, warnings);
  } catch {
    // Lists that are no lists, and other surprises.
    return { problems: [`The description inside the file is wrong. ${ONLY}`], warnings };
  }
}

function measured(gltf: Gltf, problems: string[], warnings: string[]): Checked {
  // A list can promise more numbers than the file has. Making room for them would stop the browser.
  if ((gltf.accessors ?? []).reduce((sum, { count = 0 }) => sum + Math.abs(count), 0) > 2_000_000)
    return { problems: [...problems, "The model has too many corners."], warnings };
  const { nodes = [], meshes = [], accessors = [], materials = [] } = gltf;
  const list = [nodes, meshes, accessors, materials, gltf.scenes ?? [], gltf.buffers ?? []];
  if (list.some((one) => !Array.isArray(one))) throw new Error("no list");
  if (gltf.buffers?.some(({ uri }) => uri !== undefined))
    problems.push("The file refers to other files. Put everything into the one GLB.");
  if (gltf.images?.length)
    problems.push(
      "The model has pictures (textures) on it. Remove them and use plain colours with the named surfaces.",
    );
  if (gltf.extensionsRequired?.length)
    problems.push(
      `The file needs extensions (${gltf.extensionsRequired.map(String).join(", ").slice(0, 200)}). Export it without them and without compression.`,
    );
  if (gltf.animations?.length || gltf.skins?.length)
    problems.push("The model moves. Remove animations and skins.");

  let triangles = 0;
  const low = [Infinity, Infinity, Infinity];
  const top = [-Infinity, -Infinity, -Infinity];
  const used = new Set<string>();
  let visited = 0;
  const walk = (index: number, above: Matrix, depth: number) => {
    const node = nodes[index];
    // A part can stand inside itself in a broken file.
    if (!node || depth > 40 || ++visited > 20_000) throw new Error("broken tree");
    const here = times(above, matrixOf(node));
    for (const one of meshes[node.mesh ?? -1]?.primitives ?? []) {
      const { mode = 4 } = one;
      const places = accessors[one.attributes?.POSITION ?? -1];
      if (mode < 4) continue;
      if (!isNumbers(places?.min, 3) || !isNumbers(places?.max, 3) || !places.count)
        throw new Error("no bounds");
      const count = one.indices === undefined ? places.count : (accessors[one.indices]?.count ?? 0);
      triangles += mode === 4 ? Math.floor(count / 3) : Math.max(0, count - 2);
      used.add(materials[one.material ?? -1]?.name ?? "");
      for (let corner = 0; corner < 8; corner++) {
        const p = [0, 1, 2].map((k) => (corner & (1 << k) ? places.max![k]! : places.min![k]!));
        for (let k = 0; k < 3; k++) {
          const at = here[k]! * p[0]! + here[4 + k]! * p[1]! + here[8 + k]! * p[2]! + here[12 + k]!;
          low[k] = Math.min(low[k]!, at);
          top[k] = Math.max(top[k]!, at);
        }
      }
    }
    for (const child of node.children ?? []) walk(child, here, depth + 1);
  };
  for (const root of gltf.scenes?.[gltf.scene ?? 0]?.nodes ?? []) walk(root, SAME, 0);
  if (triangles === 0) return { problems: [...problems, "The model is empty."], warnings };

  const size = [0, 1, 2].map((k) => round(top[k]! - low[k]!)) as [number, number, number];
  const said = `${size[0]} m from west to east, ${size[1]} m high, ${size[2]} m from north to south`;
  if (triangles > MODEL_LIMITS.triangles)
    problems.push(`The model has ${triangles} triangles. The limit is ${MODEL_LIMITS.triangles}.`);
  else if (triangles > MODEL_LIMITS.usual)
    warnings.push(
      `The model has ${triangles} triangles. A building usually needs fewer than ${MODEL_LIMITS.usual}.`,
    );
  if (size[0] > MODEL_LIMITS.long || size[2] > MODEL_LIMITS.long || size[1] > MODEL_LIMITS.high)
    problems.push(`The model is too large: ${said}. The unit has to be one metre.`);
  else if (Math.min(...size) < MODEL_LIMITS.short)
    problems.push(`The model is too small or flat: ${said}. The unit has to be one metre.`);
  const middle = [0, 2].map((k) => (low[k]! + top[k]!) / 2);
  if (Math.hypot(...middle) > MODEL_LIMITS.beside)
    problems.push(
      "The model lies far from the origin. 0,0,0 has to be on the ground in the middle of the outline.",
    );
  if (low[1]! > 1 || top[1]! < 1 || low[1]! < -8)
    problems.push(
      `The model does not stand on the ground: it goes from ${round(low[1]!)} m to ${round(top[1]!)} m. y points up, and y = 0 is the ground.`,
    );
  const strange = [...used].filter((name) => !surfaceOf(name));
  if (strange.length > 0)
    warnings.push(
      `Some materials have no name of a known surface (${strange
        .map((name) => name || "no name")
        .join(", ")
        .slice(0, 200)}). Known are: ${SURFACES.join(", ")}.`,
    );
  return {
    problems,
    warnings,
    model: {
      triangles,
      size,
      low: low.map(round) as [number, number, number],
      surfaces: [...used].map((name) => name.slice(0, 60)).slice(0, 40),
    },
  };
}

/** "render-ochre" and "render.001" are the surface "render". */
export const surfaceOf = (name: string) =>
  SURFACES.find((one) => new RegExp(`^${one}([^a-z].*)?$`, "i").test(name));

/** Compares a model with the outline it was made for. `wide` and `deep` are metres from west to east and from north to south. */
export function besideOutline(
  { size }: NonNullable<Checked["model"]>,
  [wide, deep]: [number, number],
): string[] {
  const off = (a: number, b: number) => Math.abs(a - b) > Math.max(2.5, b * 0.2);
  const [w, , d] = size;
  if (!off(w, wide) && !off(d, deep)) return [];
  const turned = Math.abs(wide - deep) > 3 && !off(w, deep) && !off(d, wide);
  return [
    `The model is ${w} m wide from west to east and ${d} m deep from north to south, but the outline is ${round(wide)} m by ${round(deep)} m.${
      turned ? " It seems to be turned by a quarter: x points east and z points south." : ""
    }`,
  ];
}
