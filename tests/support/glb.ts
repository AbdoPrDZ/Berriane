/** A block as a GLB file. `change` spoils its description, or makes it another one. */
export function block(
  [wide, high, deep]: [number, number, number] = [10, 6, 8],
  change: (gltf: Record<string, unknown>) => void = () => {},
  material = "render-ochre",
  /** Other numbers than those of the block. `change` has to describe them. */
  numbers?: Buffer,
): Buffer {
  const [x, z] = [wide / 2, deep / 2];
  const corners = [0, high].flatMap((y) => [-x, y, -z, x, y, -z, x, y, z, -x, y, z]);
  const faces = [
    [0, 1, 2, 3],
    [7, 6, 5, 4],
    [4, 5, 1, 0],
    [5, 6, 2, 1],
    [6, 7, 3, 2],
    [7, 4, 0, 3],
  ].flatMap(([a, b, c, d]) => [a, b, c, a, c, d]) as number[];
  const places = Buffer.from(Float32Array.from(corners).buffer);
  const index = Buffer.from(Uint16Array.from(faces).buffer);
  const data = numbers ?? Buffer.concat([places, index]);
  const gltf: Record<string, unknown> = {
    asset: { version: "2.0" },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ mesh: 0 }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0 }, indices: 1, material: 0 }] }],
    materials: [{ name: material, pbrMetallicRoughness: { baseColorFactor: [0.6, 0.4, 0.2, 1] } }],
    accessors: [
      {
        bufferView: 0,
        componentType: 5126,
        count: 8,
        type: "VEC3",
        min: [-x, 0, -z],
        max: [x, high, z],
      },
      { bufferView: 1, componentType: 5123, count: faces.length, type: "SCALAR" },
    ],
    bufferViews: [
      { buffer: 0, byteOffset: 0, byteLength: places.length },
      { buffer: 0, byteOffset: places.length, byteLength: index.length },
    ],
    buffers: [{ byteLength: data.length }],
  };
  change(gltf);
  let text = JSON.stringify(gltf);
  while (Buffer.byteLength(text) % 4) text += " ";
  const said = Buffer.from(text);
  const number = (value: number) => {
    const four = Buffer.alloc(4);
    four.writeUInt32LE(value);
    return four;
  };
  return Buffer.concat([
    Buffer.from("glTF"),
    number(2),
    number(12 + 8 + said.length + 8 + data.length),
    number(said.length),
    Buffer.from("JSON"),
    said,
    number(data.length),
    Buffer.from("BIN\0"),
    data,
  ]);
}

/** A block whose north side is an uneven wall of `parts` by `parts` little squares, two triangles each. */
export function roughWall(parts: number): Buffer {
  const places: number[] = [];
  for (let j = 0; j <= parts; j++)
    for (let i = 0; i <= parts; i++)
      places.push(5 - (10 * i) / parts, (6 * j) / parts, -4 + ((i * 7 + j * 5) % 3) * 0.02);
  const faces: number[] = [];
  for (let j = 0; j < parts; j++)
    for (let i = 0; i < parts; i++) {
      const [a, b] = [j * (parts + 1) + i, (j + 1) * (parts + 1) + i];
      faces.push(a, b + 1, a + 1, a, b, b + 1);
    }
  const data = Buffer.concat([
    Buffer.from(Float32Array.from(places).buffer),
    Buffer.from(Uint32Array.from(faces).buffer),
  ]);
  const long = places.length * 4;
  return block(
    [10, 6, 8],
    (gltf) => {
      Object.assign(gltf, {
        accessors: [
          {
            bufferView: 0,
            componentType: 5126,
            count: places.length / 3,
            type: "VEC3",
            min: [-5, 0, -4],
            max: [5, 6, 4],
          },
          { bufferView: 1, componentType: 5125, count: faces.length, type: "SCALAR" },
        ],
        bufferViews: [
          { buffer: 0, byteOffset: 0, byteLength: long },
          { buffer: 0, byteOffset: long, byteLength: data.length - long },
        ],
        buffers: [{ byteLength: data.length }],
      });
    },
    "render",
    data,
  );
}
