import corrections from "../../../data/corrections.json";

/** Draws the official plan so that it lies on the map. It is only looked at here and never published. */
export async function planPicture(
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  perMetre: number,
) {
  const picture = new Image();
  picture.src = `/assets/download/${corrections.plan.file}`;
  await picture.decode();
  const from = new OffscreenCanvas(picture.width, picture.height).getContext("2d")!;
  from.drawImage(picture, 0, 0);
  const source = from.getImageData(0, 0, picture.width, picture.height);
  const [width, height] = [(x1 - x0) * perMetre, (z1 - z0) * perMetre];
  const canvas = new OffscreenCanvas(width, height);
  const to = canvas.getContext("2d")!;
  const out = to.createImageData(width, height);
  const c = corrections.plan.coefficients as [number, number][];
  for (let j = 0; j < height; j++)
    for (let i = 0; i < width; i++) {
      const x = (x0 + i / perMetre) / 300;
      const z = (z0 + j / perMetre) / 300;
      const terms = [x, z, 1, x * x, x * z, z * z];
      const u = Math.round(terms.reduce((sum, t, k) => sum + t * c[k]![0], 0));
      const v = Math.round(terms.reduce((sum, t, k) => sum + t * c[k]![1], 0));
      // Only the drawing itself, not the page around it.
      if (u < 200 || v < 765 || u > 905 || v > 1320) continue;
      const at = (v * source.width + u) * 4;
      out.data.set(source.data.subarray(at, at + 4), (j * width + i) * 4);
    }
  to.putImageData(out, 0, 0);
  return canvas;
}
