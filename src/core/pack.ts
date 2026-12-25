// Files with many numbers: a short description in JSON, and behind it the numbers as they are in memory.

type Numbers = Uint8Array | Int16Array | Uint16Array | Int32Array | Float32Array;
const KINDS = { Uint8Array, Int16Array, Uint16Array, Int32Array, Float32Array };
type Kind = keyof typeof KINDS;

export interface Unpacked<About> {
  about: About;
  arrays: Record<string, Numbers>;
}

export function pack(about: unknown, arrays: Record<string, Numbers>): Uint8Array {
  let at = 0;
  const parts = Object.entries(arrays).map(([name, numbers]) => {
    const part = { name, kind: numbers.constructor.name as Kind, at, length: numbers.length };
    at += Math.ceil(numbers.byteLength / 4) * 4;
    return part;
  });
  const text = new TextEncoder().encode(JSON.stringify({ about, parts }));
  const start = 4 + Math.ceil(text.length / 4) * 4;
  const bytes = new Uint8Array(start + at);
  new DataView(bytes.buffer).setUint32(0, text.length, true);
  bytes.set(text, 4);
  for (const part of parts) {
    const { buffer, byteOffset, byteLength } = arrays[part.name]!;
    bytes.set(new Uint8Array(buffer, byteOffset, byteLength), start + part.at);
  }
  return bytes;
}

export function unpack<About>(bytes: Uint8Array): Unpacked<About> {
  // The numbers have to begin at a multiple of four.
  const own = bytes.byteOffset % 4 ? bytes.slice() : bytes;
  const size = new DataView(own.buffer, own.byteOffset).getUint32(0, true);
  const { about, parts } = JSON.parse(new TextDecoder().decode(own.subarray(4, 4 + size))) as {
    about: About;
    parts: { name: string; kind: Kind; at: number; length: number }[];
  };
  const start = own.byteOffset + 4 + Math.ceil(size / 4) * 4;
  const arrays: Record<string, Numbers> = {};
  for (const { name, kind, at, length } of parts)
    arrays[name] = new KINDS[kind](own.buffer as ArrayBuffer, start + at, length);
  return { about, arrays };
}

/** Smooth numbers in rows become small ones, which can be packed much tighter. */
export function toSteps(rows: Uint16Array, width: number): Uint16Array {
  return rows.map((value, i) => {
    const left = i % width ? rows[i - 1]! : 0;
    const above = i >= width ? rows[i - width]! : 0;
    const corner = i % width && i >= width ? rows[i - width - 1]! : 0;
    // Only the lowest 16 bits count: too large a number starts again at zero, there and back.
    const step = ((value - left - above + corner) << 16) >> 16;
    // Small steps up and down both become small numbers.
    return ((step << 1) ^ (step >> 31)) & 0xffff;
  });
}

export function fromSteps(steps: Uint16Array, width: number): Uint16Array {
  const rows = new Uint16Array(steps.length);
  for (let i = 0; i < steps.length; i++) {
    const step = (steps[i]! >>> 1) ^ -(steps[i]! & 1);
    const left = i % width ? rows[i - 1]! : 0;
    const above = i >= width ? rows[i - width]! : 0;
    const corner = i % width && i >= width ? rows[i - width - 1]! : 0;
    rows[i] = step + left + above - corner;
  }
  return rows;
}
