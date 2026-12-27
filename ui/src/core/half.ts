// Numbers in 16 bits, as the graphics card reads them.

/** Heights in the pictures of the shade are counted from here, so small steps are not lost. */
export const SHADE_BASE = 500;

const float = new Float32Array(1);
const bits = new Uint32Array(float.buffer);
/** A number in 16 bits. Tiny ones become zero. */
export function toHalf(value: number): number {
  float[0] = value;
  const b = bits[0]!;
  const sign = (b >>> 16) & 0x8000;
  const power = ((b >>> 23) & 0xff) - 112;
  if (power <= 0) return sign;
  if (power >= 31) return sign | 0x7bff;
  return sign | (power << 10) | ((b >>> 13) & 0x3ff);
}

/** The number behind 16 bits. */
export function fromHalf(half: number): number {
  const power = (half >>> 10) & 0x1f;
  if (!power) return 0;
  const value = 2 ** (power - 15) * (1 + (half & 0x3ff) / 1024);
  return half & 0x8000 ? -value : value;
}
