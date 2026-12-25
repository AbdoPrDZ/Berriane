import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { gzipSync } from "node:zlib";
import { assetRecords, type AssetRecords } from "../../src/data/schemas.ts";

export const root = join(import.meta.dirname, "../..");
/** Where the made files go. The tests send them somewhere else. */
const out = process.env.BERRIANE_OUT ?? root;
export const download = (path: string) => join(root, "assets/download", path);
export const readJson = <T>(path: string): T =>
  JSON.parse(readFileSync(join(root, path), "utf8")) as T;

export type Credit = AssetRecords["files"][number]["credits"][number];
export const CREDITS = {
  osm: {
    author: "OpenStreetMap contributors",
    source: "https://www.openstreetmap.org/copyright",
    licence: "ODbL 1.0",
  },
  microsoft: {
    author: "Microsoft",
    source: "https://github.com/microsoft/GlobalMLBuildingFootprints",
    licence: "ODbL 1.0",
  },
  copernicus: {
    author:
      "© DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018, provided under COPERNICUS by the European Union and ESA",
    source: "https://registry.opendata.aws/copernicus-dem/",
    licence: "Copernicus DEM licence, free with credit",
  },
  sentinel: {
    author:
      "Sentinel-2 cloudless by EOX IT Services GmbH, contains modified Copernicus Sentinel data 2016",
    source: "https://s2maps.eu",
    licence: "CC BY 4.0",
  },
  movements: {
    author: "Quaternius",
    source: "https://opengameart.org/content/universal-animation-library",
    licence: "CC0 1.0",
  },
  project: { author: "This project", source: "This project", licence: "As the project" },
  plex: {
    author: "IBM Plex Sans Arabic, © 2019 IBM Corp.",
    source: "https://github.com/IBM/plex",
    licence: "SIL Open Font License 1.1",
  },
  kufi: {
    author: "Reem Kufi, © 2015-2022 The Reem Kufi Project Authors",
    source: "https://github.com/aliftype/reem-kufi",
    licence: "SIL Open Font License 1.1",
  },
} satisfies Record<string, Credit>;

export const FROM = {
  osm: "maps/osm_berriane_2026-12-23.json",
  microsoft: "maps/ms_building_footprints_berriane.json",
  copernicus: "terrain/Copernicus_DSM_GLO30_N32_E003.tif",
  sentinel: "satellite/sentinel2_cloudless_2016.jpg",
};

/** Writes a file of `public/assets/` and its record in `data/assets.json`. */
export function publish(
  file: string,
  content: Uint8Array | string,
  about: Omit<AssetRecords["files"][number], "file">,
) {
  const path = join(out, "public/assets", file);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, content);
  console.log(`  public/assets/${file}: ${Math.round(content.length / 1024)} kB`);
  if (out !== root) return;
  const records = assetRecords.parse(readJson("data/assets.json"));
  const files = [...records.files.filter((one) => one.file !== file), { file, ...about }];
  files.sort((a, b) => (a.file < b.file ? -1 : 1));
  writeFileSync(
    join(root, "data/assets.json"),
    `${JSON.stringify({ ...records, files }, null, 2)}\n`,
  );
}

/** Keeps a list of what was decided. It is no file of the application. */
export function keep(file: string, content: unknown) {
  mkdirSync(dirname(join(out, file)), { recursive: true });
  writeFileSync(join(out, file), JSON.stringify(content));
}

export const squeeze = (bytes: Uint8Array) => gzipSync(bytes, { level: 9 });
