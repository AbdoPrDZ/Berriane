/**
 * Takes a photograph apart and puts it together again without what a camera hides in it: place, time, name of the owner, a small
 * second picture. What draws the picture stays as it is. Gives nothing when it is no JPEG.
 */
export function cleanJpeg(
  file: Uint8Array,
): { bytes: Uint8Array; size: [number, number] } | undefined {
  if (file[0] !== 0xff || file[1] !== 0xd8) return undefined;
  const parts: Uint8Array[] = [file.subarray(0, 2)];
  let size: [number, number] | undefined;
  let at = 2;
  while (at + 4 <= file.length) {
    if (file[at] !== 0xff) return undefined;
    const mark = file[at + 1]!;
    // Filling between two parts.
    if (mark === 0xff) {
      at++;
      continue;
    }
    const long = (file[at + 2]! << 8) | file[at + 3]!;
    const end = at + 2 + long;
    if (long < 2 || end > file.length) return undefined;
    // 0xc0 to 0xcf describe the picture, but for three of them.
    if (mark >= 0xc0 && mark <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(mark)) {
      if (size || long < 8) return undefined;
      size = [(file[at + 7]! << 8) | file[at + 8]!, (file[at + 5]! << 8) | file[at + 6]!];
    }
    // 0xee says how the colours are stored. All others of 0xe0 to 0xef, and 0xfe, are only words about the picture.
    const isWords = (mark >= 0xe0 && mark <= 0xef && mark !== 0xee) || mark === 0xfe;
    if (!isWords) parts.push(file.subarray(at, end));
    at = end;
    if (mark === 0xda) {
      // The picture itself follows, up to its end. Nothing may hang behind it.
      const last = endOf(file, at);
      if (!size || size[0] === 0 || size[1] === 0 || last === undefined) return undefined;
      parts.push(...last);
      return { bytes: Buffer.concat(parts), size };
    }
  }
  return undefined;
}

/** From the first line of the picture to its end. A picture that sharpens step by step has more parts between its lines. */
function endOf(file: Uint8Array, start: number): Uint8Array[] | undefined {
  const parts: Uint8Array[] = [];
  let from = start;
  let at = start;
  while (at + 1 < file.length) {
    if (file[at] !== 0xff) {
      at++;
      continue;
    }
    const mark = file[at + 1]!;
    if (mark === 0xd9) return [...parts, file.subarray(from, at + 2)];
    if (mark === 0 || mark === 0xff || (mark >= 0xd0 && mark <= 0xd7)) {
      at += mark === 0xff ? 1 : 2;
      continue;
    }
    if (at + 4 > file.length) return undefined;
    const end = at + 2 + ((file[at + 2]! << 8) | file[at + 3]!);
    if (end > file.length) return undefined;
    if ((mark >= 0xe0 && mark <= 0xef) || mark === 0xfe) {
      parts.push(file.subarray(from, at));
      from = end;
    }
    at = end;
  }
  return undefined;
}
