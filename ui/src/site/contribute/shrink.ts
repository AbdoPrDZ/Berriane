import { PHOTO_LIMITS } from "../../data/contribution.ts";

/**
 * Draws a photograph anew as a JPEG that is not longer than needed. What the camera wrote into the file, like the place, does not come
 * along. Fails when the browser cannot read it.
 */
export async function shrink(file: Blob): Promise<Blob> {
  const picture = await createImageBitmap(file, { imageOrientation: "from-image" });
  try {
    const share = Math.min(1, PHOTO_LIMITS.points / Math.max(picture.width, picture.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(picture.width * share));
    canvas.height = Math.max(1, Math.round(picture.height * share));
    const to = canvas.getContext("2d")!;
    // A PNG can have holes.
    to.fillStyle = "#fff";
    to.fillRect(0, 0, canvas.width, canvas.height);
    to.imageSmoothingQuality = "high";
    to.drawImage(picture, 0, 0, canvas.width, canvas.height);
    for (const quality of [0.88, 0.7, 0.5]) {
      const made = await new Promise<Blob | null>((done) =>
        canvas.toBlob(done, "image/jpeg", quality),
      );
      if (made && made.size <= PHOTO_LIMITS.bytes) return made;
    }
    throw new Error("The photograph stays too large");
  } finally {
    picture.close();
  }
}
