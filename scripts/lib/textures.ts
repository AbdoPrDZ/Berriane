// Packs the photographs of surfaces into two tall pictures: one with their colours, one with their relief.

import { join } from "node:path";
import sharp from "sharp";
import { LAYERS } from "../../ui/src/world/materials/layers.ts";
import { download, publish } from "./files.ts";

const linear = Float32Array.from({ length: 256 }, (_, i) => {
  const v = i / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
});

const read = async (from: string, kind: string, side: number, channels: 1 | 3) => {
  const file = sharp(download(join("textures", from, `${kind}.jpg`))).resize(side, side);
  return (channels === 1 ? file.greyscale() : file.removeAlpha()).raw().toBuffer();
};

export async function makeSurfaces(level: string, side: number) {
  const points = side * side;
  const colours = Buffer.alloc(points * 3 * LAYERS.length);
  const relief = Buffer.alloc(points * 3 * LAYERS.length);
  await Promise.all(
    LAYERS.map(async ({ from }, layer) => {
      const [colour, lean, height] = await Promise.all([
        read(from, "Color", side, 3),
        read(from, "NormalGL", side, 3),
        read(from, "Displacement", side, 1),
      ]);
      // Only the differences from the usual colour stay. The colour itself comes from the thing that is drawn.
      const mean = [0, 0, 0];
      for (let i = 0; i < points * 3; i++) mean[i % 3]! += linear[colour[i]!]! / points;
      const start = layer * points * 3;
      for (let i = 0; i < points; i++) {
        const share = [0, 1, 2].map((c) => linear[colour[i * 3 + c]!]! / mean[c]!);
        const light = share[0]! * 0.3 + share[1]! * 0.55 + share[2]! * 0.15;
        // Single stones of the photograph have strong colours that Berriane does not have.
        share.forEach((value, c) => {
          const calm = light + (value - light) * 0.45;
          colours[start + i * 3 + c] = Math.min(255, Math.round((Math.sqrt(calm) / 2) * 255));
        });
      }
      const sorted = Uint8Array.from(height).sort();
      const low = sorted[Math.floor(points * 0.01)]!;
      const high = Math.max(low + 1, sorted[Math.floor(points * 0.99)]!);
      for (let i = 0; i < points; i++) {
        relief[start + i * 3] = lean[i * 3]!;
        relief[start + i * 3 + 1] = lean[i * 3 + 1]!;
        const h = (height[i]! - low) / (high - low);
        relief[start + i * 3 + 2] = Math.round(Math.min(1, Math.max(0, h)) * 255);
      }
    }),
  );
  const about = {
    credits: LAYERS.map(({ from }) => ({
      // The names at Poly Haven are written in small letters.
      ...(from === from.toLowerCase()
        ? {
            author: "Dimitrios Savva and Dario Barresi, Poly Haven",
            source: `https://polyhaven.com/a/${from}`,
          }
        : { author: "ambientCG", source: `https://ambientcg.com/a/${from}` }),
      licence: "CC0 1.0",
    })),
    from: LAYERS.flatMap(({ from }) =>
      ["Color", "NormalGL", "Displacement"].map((kind) => `textures/${from}/${kind}.jpg`),
    ),
  };
  const raw = { width: side, height: side * LAYERS.length, channels: 3 as const };
  const pack = (data: Buffer, quality: number) =>
    sharp(data, { raw }).avif({ quality, chromaSubsampling: "4:4:4", effort: 4 }).toBuffer();
  const [a, b] = await Promise.all([pack(colours, 58), pack(relief, 62)]);
  publish(`textures/colour-${level}.avif`, a, {
    title: "Grain of the surfaces",
    ...about,
    changes: "Made smaller, their usual colour taken out, packed into one picture",
  });
  publish(`textures/relief-${level}.avif`, b, {
    title: "Relief of the surfaces",
    ...about,
    changes: "Made smaller, lean and height packed into one picture",
  });
}
