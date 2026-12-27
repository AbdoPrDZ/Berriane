/** A block as a GLB file. `change` spoils its description, or makes it another one. */
export function block(
  [wide, high, deep]: [number, number, number] = [10, 6, 8],
  change: (gltf: Record<string, unknown>) => void = () => {},
  material = "render-ochre",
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
  const data = Buffer.concat([places, index]);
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
