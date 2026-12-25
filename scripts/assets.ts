// Makes the pictures of surfaces and the movements of the visitor for the browser. Needs `assets/download/`:
//   npm run assets
//   npm run assets -- figure     only one of them: surfaces, land, figure, photos or fonts

import { readFileSync } from "node:fs";
import sharp from "sharp";
import { pictureList } from "../src/data/schemas.ts";
import { SIDES } from "../src/world/materials/layers.ts";
import { onlyMovements } from "./lib/figure.ts";
import { CREDITS, download, FROM, publish, readJson } from "./lib/files.ts";
import { sizeOf } from "./lib/pictures.ts";
import { makeSurfaces } from "./lib/textures.ts";

const PARTS = {
  surfaces: async () => {
    for (const [level, side] of Object.entries(SIDES)) await makeSurfaces(level, side);
  },
  // The colours of the land from above. Slightly soft, so single cells of the satellite are not seen.
  land: async () => {
    const land = await sharp(download(FROM.sentinel))
      .resize(1024, 1024, { fit: "fill" })
      .blur(1.2)
      .webp({ quality: 82 })
      .toBuffer();
    publish("textures/land.webp", land, {
      title: "Colours of the land",
      credits: [CREDITS.sentinel],
      from: [FROM.sentinel],
      changes: "Made smaller and softer",
    });
  },
  figure: () => {
    const from = "models/visitor_movements.glb";
    const names = ["idle", "walk", "jog", "sprint", "jump", "fall", "land"];
    publish("figure.glb", onlyMovements(readFileSync(download(from)), names), {
      title: "Movements of the visitor",
      credits: [CREDITS.movements],
      from: [from],
      changes: `Only the skeleton and ${names.length} movements. The body is made by the project`,
    });
  },
  // The photographs beside the landmarks. Only those whose licence allows it: npm run check:sources
  photos: async () => {
    for (const one of pictureList.parse(readJson("data/pictures.json")).pictures) {
      const [left, top, width, height] = one.crop;
      const small = await sharp(download(one.file))
        .extract({ left, top, width, height })
        .resize(...sizeOf(one), { fit: "fill" })
        .webp({ quality: 80 })
        .toBuffer();
      const { author, source, licence } = one;
      publish(`photos/${one.id}.webp`, small, {
        title: `Photograph ${one.id}`,
        credits: [{ author, source, licence }],
        from: [one.file],
        changes: "Cut and made smaller",
      });
    }
  },
  fonts: () => {
    const FONTS = {
      "ibm-plex-sans-arabic-arabic-400-normal.woff2": "plex-arabic-400",
      "ibm-plex-sans-arabic-arabic-600-normal.woff2": "plex-arabic-600",
      "ibm-plex-sans-arabic-latin-400-normal.woff2": "plex-latin-400",
      "ibm-plex-sans-arabic-latin-600-normal.woff2": "plex-latin-600",
      "reem-kufi-arabic-wght-normal.woff2": "kufi-arabic",
      "reem-kufi-latin-wght-normal.woff2": "kufi-latin",
    };
    for (const [from, name] of Object.entries(FONTS))
      publish(`fonts/${name}.woff2`, readFileSync(download(`fonts/${from}`)), {
        title: `Letters ${name}`,
        credits: [name.startsWith("plex") ? CREDITS.plex : CREDITS.kufi],
        from: [`fonts/${from}`],
      });
    // The licence of a font has to come with it.
    for (const [from, name, credit] of [
      ["fonts/IBM_Plex_Sans_Arabic_LICENSE.txt", "plex-licence", CREDITS.plex],
      ["fonts/Reem_Kufi_LICENSE.txt", "kufi-licence", CREDITS.kufi],
    ] as const)
      publish(`fonts/${name}.txt`, readFileSync(download(from)), {
        title: `Licence of the letters ${name}`,
        credits: [credit],
        from: [from],
      });
  },
};

const asked = process.argv.slice(2);
for (const [name, make] of Object.entries(PARTS))
  if (!asked.length || asked.includes(name)) await make();
