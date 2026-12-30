// Makes what people send small before it is kept: photographs become WebP, with a small one beside them for lists, and models are zipped.

import { promisify } from "node:util";
import { gunzip, gzip } from "node:zlib";
import sharp from "sharp";
import { MODEL_LIMITS } from "../ui/src/data/glb.ts";
import { FACE } from "../ui/src/data/account.ts";
import { PHOTO_LIMITS, SMALL_PHOTO } from "../ui/src/data/contribution.ts";
import { Refused } from "./refusal.ts";

// The server is small, and pictures need much room while they are open. Nothing is kept of them between two.
sharp.cache(false);
sharp.concurrency(1);

/** Of 100. Walls and doors stay sharp enough to measure, at about half the bytes of the JPEG. */
const QUALITY = { whole: 82, small: 60, face: 80 };

let last: Promise<unknown> = Promise.resolve();
/** One after the other, however many arrive at once. */
function inTurn<Made>(work: () => Promise<Made>): Promise<Made> {
  const next = last.then(work, work);
  last = next.catch(() => {});
  return next;
}

const MOST_POINTS = (PHOTO_LIMITS.points * 2) ** 2;

export interface PackedPhoto {
  whole: Buffer;
  small: Buffer;
  size: [number, number];
}
/** Takes a JPEG that `cleanJpeg` has looked at. What cannot be drawn is refused. */
export const packPhoto = (file: Uint8Array): Promise<PackedPhoto> =>
  inTurn(async () => {
    const most = PHOTO_LIMITS.points;
    const picture = sharp(file, { failOn: "error", limitInputPixels: MOST_POINTS });
    const made = (side: number, quality: number) =>
      picture
        .clone()
        .resize(side, side, { fit: "inside", withoutEnlargement: true })
        .webp({ quality })
        .toBuffer({ resolveWithObject: true });
    try {
      const { data: whole, info } = await made(most, QUALITY.whole);
      const { data: small } = await made(SMALL_PHOTO, QUALITY.small);
      return { whole, small, size: [info.width, info.height] };
    } catch {
      throw new Refused("file");
    }
  });

/** The picture beside a name: a square, drawn anew, so nothing that the camera wrote stays in it. */
export const packFace = (file: Uint8Array): Promise<Buffer> =>
  inTurn(async () => {
    try {
      return await sharp(file, { failOn: "error", limitInputPixels: MOST_POINTS })
        .resize(FACE.points, FACE.points, { fit: "cover" })
        .webp({ quality: QUALITY.face })
        .toBuffer();
    } catch {
      throw new Refused("file");
    }
  });

export const zip = (file: Uint8Array): Promise<Buffer> => promisify(gzip)(file, { level: 9 });

/** The page sends models zipped. A small file can hold a huge one, so it stops at the limit. */
export async function unzip(file: Uint8Array): Promise<Buffer> {
  try {
    return await promisify(gunzip)(file, { maxOutputLength: MODEL_LIMITS.bytes });
  } catch (error) {
    const isLarge = (error as NodeJS.ErrnoException).code === "ERR_BUFFER_TOO_LARGE";
    throw new Refused(isLarge ? "large" : "file");
  }
}
