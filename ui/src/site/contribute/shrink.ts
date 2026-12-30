import { PHOTO_LIMITS } from "../../data/contribution.ts";

/**
 * Draws a photograph anew as a JPEG that is not longer than needed. What the camera wrote into the file, like the place, does not come
 * along. With `square` only the middle is kept. Fails when the browser cannot read it.
 */
export async function shrink(
  file: Blob,
  { points, bytes }: { points: number; bytes: number } = PHOTO_LIMITS,
  square = false,
): Promise<Blob> {
  const picture = await createImageBitmap(file, { imageOrientation: "from-image" });
  try {
    const least = Math.min(picture.width, picture.height);
    const [wide, high] = square ? [least, least] : [picture.width, picture.height];
    const share = Math.min(1, points / Math.max(wide, high));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(wide * share));
    canvas.height = Math.max(1, Math.round(high * share));
    const to = canvas.getContext("2d")!;
    // A PNG can have holes.
    to.fillStyle = "#fff";
    to.fillRect(0, 0, canvas.width, canvas.height);
    to.imageSmoothingQuality = "high";
    const [left, top] = [(picture.width - wide) / 2, (picture.height - high) / 2];
    to.drawImage(picture, left, top, wide, high, 0, 0, canvas.width, canvas.height);
    for (const quality of [0.88, 0.7, 0.5]) {
      const made = await new Promise<Blob | null>((done) =>
        canvas.toBlob(done, "image/jpeg", quality),
      );
      if (made && made.size <= bytes) return made;
    }
    throw new Error("The photograph stays too large");
  } finally {
    picture.close();
  }
}
