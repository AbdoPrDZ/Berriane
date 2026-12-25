// The made files of the town, as the browser gets them. For the scripts and the tests.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";
import { Ground } from "../../src/core/ground.ts";
import { readHouses, readQuarters } from "../../src/core/houses.ts";
import { readGrove } from "../../src/core/plants.ts";
import type { Point } from "../../src/core/shapes.ts";
import { StreetMap, type Street } from "../../src/core/streets.ts";
import type { Sites } from "../../src/core/sites.ts";
import type { StreetFile } from "../../src/data/schemas.ts";
import { townOf } from "../../src/world/town.ts";

export const root = join(import.meta.dirname, "../..");
const file = (name: string) => readFileSync(join(root, "public/assets", name));

export const readPacked = (name: string): Uint8Array => gunzipSync(file(name));
export const ground = Ground.from(readPacked("terrain.bin"));
const made = JSON.parse(file("streets.json").toString()) as StreetFile;
export const streets = made.streets as Street[];
export const streetMap = new StreetMap(streets);
export const ksar = made.ring as Point[];
export const open = made.open;
export const islands = made.islands;
export const wadis = made.wadis as { width: number; line: Point[] }[];
export const houses = readHouses(readPacked("buildings.bin"));
/** The houses outside the ksar. */
export const outside = readQuarters(readPacked("quarters.bin"));
export const sites = JSON.parse(file("sites.json").toString()) as Sites;
export const grove = readGrove(readPacked("plants.bin"));
export const town = townOf(ground, sites, houses, grove);
