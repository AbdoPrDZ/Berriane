/** Points from side to side of a photograph in a panel. Wide screens show two for each. */
const WIDE = 760;

/** Width and height of a published photograph. None is made larger than it was. */
export function sizeOf({ crop: [, , width, height] }: { crop: number[] }): [number, number] {
  const wide = Math.min(WIDE, width!);
  return [wide, Math.round((wide * height!) / width!)];
}
