import { Ground } from "../core/ground.ts";
import { readGrove } from "../core/plants.ts";
import { readHouses } from "../core/houses.ts";
import { loadBytes } from "./bytes.ts";
import { load, tidy } from "./kept.ts";
import type { CreditFile, LandmarkFile, StreetFile, Views } from "./schemas.ts";

/** Where the files of `public/` are, also when the page lies in a folder of a web server. */
const HERE = import.meta.env.BASE_URL;

/** A short mark for the content of each file. The build puts them in: see vite.config.ts. */
declare const __VERSIONS__: Record<string, string>;

export function fileAddress(file: string) {
  const address = new URL(`${HERE}assets/${file}`, document.baseURI);
  const version = __VERSIONS__[file];
  if (version) address.searchParams.set("v", version);
  return address.href;
}
/** Makes room by forgetting the files of older versions of the page. */
export const forgetOldFiles = () => tidy(new Set(Object.keys(__VERSIONS__).map(fileAddress)));

/** The files of the town, for the work in the background. */
export const FILES = {
  terrain: fileAddress("terrain.bin"),
  sites: fileAddress("sites.json"),
  buildings: fileAddress("buildings.bin"),
  quarters: fileAddress("quarters.bin"),
  streets: fileAddress("streets.json"),
  plants: fileAddress("plants.bin"),
  facts: fileAddress("landmarks.json"),
};

export async function loadJson<T>(file: string): Promise<T> {
  return (await (await load(fileAddress(file))).json()) as T;
}

export const loadGround = async () => Ground.from(await loadBytes(fileAddress("terrain.bin")));
export const loadGrove = async () => readGrove(await loadBytes(fileAddress("plants.bin")));
export const loadFacts = () => loadJson<LandmarkFile>("landmarks.json");
export const loadViews = () => loadJson<Views>("views.json");
export const loadCredits = () => loadJson<CreditFile>("credits.json");
export const loadStreets = () => loadJson<StreetFile>("streets.json");
export const loadHouses = async () => readHouses(await loadBytes(fileAddress("buildings.bin")));
