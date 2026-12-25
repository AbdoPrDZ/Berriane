// Takes the movements that the visitor needs out of a file with more of them.

/** The parts of a GLB file that matter here. */
interface Model {
  accessors: { bufferView: number }[];
  bufferViews: { byteOffset?: number; byteLength: number; buffer: number }[];
  buffers: { byteLength: number }[];
  animations: { name: string; samplers: { input: number; output: number }[] }[];
  [more: string]: unknown;
}

const [JSON_PART, BINARY_PART] = [0x4e4f534a, 0x004e4942];
const padded = (part: Buffer, by: number) =>
  Buffer.concat([part, Buffer.alloc((4 - (part.length % 4)) % 4, by)]);

export function onlyMovements(file: Buffer, names: readonly string[]): Buffer {
  const long = file.readUInt32LE(12);
  const model = JSON.parse(file.toString("utf8", 20, 20 + long)) as Model;
  const data = file.subarray(28 + long);
  const missing = names.filter((name) => !model.animations.some((one) => one.name === name));
  if (missing.length) throw new Error(`The file has no movement called ${missing.join(", ")}`);
  model.animations = model.animations.filter(({ name }) => names.includes(name));

  // Only the numbers of these movements stay, each of them once.
  const [accessors, views, parts] = [model.accessors, model.bufferViews, [] as Buffer[]];
  Object.assign(model, { accessors: [], bufferViews: [] });
  const moved = new Map<number, number>();
  let size = 0;
  const keep = (index: number) => {
    const known = moved.get(index);
    if (known !== undefined) return known;
    const accessor = accessors[index]!;
    const { byteOffset = 0, byteLength } = views[accessor.bufferView]!;
    const part = padded(data.subarray(byteOffset, byteOffset + byteLength), 0);
    model.bufferViews.push({ buffer: 0, byteOffset: size, byteLength });
    model.accessors.push({ ...accessor, bufferView: model.bufferViews.length - 1 });
    parts.push(part);
    size += part.length;
    moved.set(index, model.accessors.length - 1);
    return model.accessors.length - 1;
  };
  for (const { samplers } of model.animations)
    for (const one of samplers) [one.input, one.output] = [keep(one.input), keep(one.output)];
  model.buffers = [{ byteLength: size }];

  const text = padded(Buffer.from(JSON.stringify(model)), 0x20);
  const head = Buffer.alloc(20);
  const whole = 28 + text.length + size;
  [0x46546c67, 2, whole, text.length, JSON_PART].forEach((n, i) => head.writeUInt32LE(n, i * 4));
  const between = Buffer.alloc(8);
  between.writeUInt32LE(size, 0);
  between.writeUInt32LE(BINARY_PART, 4);
  return Buffer.concat([head, text, between, ...parts]);
}
