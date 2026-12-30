// Work that would make the page stand still if it were done beside the drawing.

import { FRAMES, makeCover, makeKinds, type CoverInput } from "../core/cover.ts";
import { Ground } from "../core/ground.ts";
import { roofsOf } from "../core/horizon.ts";
import { readGiven } from "../core/given.ts";
import { readHouses, readQuarters, type Quarter } from "../core/houses.ts";
import { readGrove } from "../core/plants.ts";
import type { Sites } from "../core/sites.ts";
import { skyOf } from "../core/sky.ts";
import { sunOf, towards, type Preset } from "../core/sun.ts";
import { ZONES, type Zone } from "../lighting/frames.ts";
import { light, prepare, type Prepared } from "../lighting/zones.ts";
import { drawKsar, drawTile } from "../world/architecture/ksar/tiles.ts";
import { drawFronts } from "../world/architecture/town/fronts.ts";
import { drawPart, tilesOf as tilesIn } from "../world/architecture/town/tiles.ts";
import { drawLandmarks } from "../world/landmarks/draw.ts";
import { obstaclesOf } from "../world/obstacles.ts";
import { drawRoad } from "../world/streets/road.ts";
import { townOf, type Town } from "../world/town.ts";
import { LAYERS } from "../world/materials/layers.ts";
import { buffersOf } from "../world/shapes/builder.ts";
import { drawGardens } from "../world/vegetation/gardens.ts";
import { loadBytes } from "./bytes.ts";
import { load } from "./kept.ts";
import type { LandmarkFile, StreetFile } from "./schemas.ts";

/** Where the files of the town are. */
export interface Files {
  terrain: string;
  sites: string;
  buildings: string;
  given: string;
  quarters: string;
  streets: string;
  plants: string;
  facts: string;
}

/** The result, and which parts of it are handed over instead of copied. */
type Done = [result: unknown, give: Transferable[]];

const json = async <T>(address: string) => (await (await load(address)).json()) as T;

/** Loads something once for all jobs. What could not be loaded is asked for again the next time. */
function once<T>(load: (files: Files) => Promise<T>) {
  let made: Promise<T> | undefined;
  return (files: Files) =>
    (made ??= load(files).catch((error: unknown) => {
      made = undefined;
      throw error;
    }));
}

/** The town as every job here needs it. */
const town = once<Town>(async ({ terrain, sites, buildings, given, plants }) => {
  const [ground, all, houses, shapes, grove] = await Promise.all([
    loadBytes(terrain),
    json<Sites>(sites),
    loadBytes(buildings),
    loadBytes(given),
    loadBytes(plants),
  ]);
  return townOf(Ground.from(ground), all, readHouses(houses), readGrove(grove), readGiven(shapes));
});
/** The houses outside the ksar. */
const quarters = once<Quarter[]>(async (files) => readQuarters(await loadBytes(files.quarters)));
const streets = once((files) => json<StreetFile>(files.streets));
const facts = once((files) => json<LandmarkFile>(files.facts));

/** What a worker has worked out once for a zone. The other hours of the day need it again. */
const prepared = new Map<Zone, Promise<Prepared>>();

const jobs = {
  sky: (preset: Preset) => {
    const way = towards(sunOf(preset));
    // At dusk the air high up is bluer than this simple model of it, and at midday the real sky is brighter.
    const tint: Partial<Record<Preset, [number, number, number]>> = {
      blue: [0.37, 0.94, 1.34],
      midday: [1.45, 1.4, 1.3],
    };
    // The dust in the air makes the sky opposite the evening paler than clean air would.
    const sky = skyOf(way, tint[preset], preset === "blue" ? 0.24 : 0);
    return [{ way, ...sky }, [sky.picture.buffer, sky.round.buffer]] satisfies Done;
  },
  cover: ({ zone, input }: { zone: keyof typeof FRAMES; input: CoverInput }) => {
    const cover = makeCover(FRAMES[zone], input);
    return [cover, [cover.buffer]] satisfies Done;
  },
  kinds: (input: CoverInput) => {
    const kinds = makeKinds(FRAMES.ksar, input);
    return [kinds, [kinds.buffer]] satisfies Done;
  },
  /** The houses of the ksar, in tiles. */
  ksar: async (files: Files) => {
    const tiles = drawKsar(await town(files));
    return [
      tiles,
      tiles.flatMap(({ middle, far }) => [...buffersOf(middle), ...buffersOf(far)]),
    ] satisfies Done;
  },
  /** One tile of them as it is seen from close by. */
  tile: async ({ files, key }: { files: Files; key: string }) => {
    const shape = drawTile(await town(files), key, 0);
    return [shape, buffersOf(shape)] satisfies Done;
  },
  /** A part of the houses outside the ksar, in tiles, in their simple form. */
  quarters: async ({ files, part, parts }: { files: Files; part: number; parts: number }) => {
    const tiles = drawPart(await quarters(files), part, parts);
    return [tiles, tiles.flatMap(({ shape }) => buffersOf(shape))] satisfies Done;
  },
  /** One tile of them as it is seen from the street. */
  fronts: async ({ files, key }: { files: Files; key: string }) => {
    const [{ ground }, houses] = await Promise.all([town(files), quarters(files)]);
    const which = tilesIn(houses).get(key) ?? [];
    const shape = drawFronts(which, houses, (x, z) => ground.at(x, z));
    return [shape, buffersOf(shape)] satisfies Done;
  },
  /** The landmarks, each in three levels of detail. */
  landmarks: async ({ files, only }: { files: Files; only?: string | undefined }) => {
    const [all, { landmarks }] = await Promise.all([town(files), facts(files)]);
    const looks = new Map(landmarks.map(({ id, look }) => [id, look]));
    const drawn = drawLandmarks(all, { only, looks });
    return [drawn, drawn.flatMap(({ shapes }) => shapes.flatMap(buffersOf))] satisfies Done;
  },
  /** Garden walls, wells, channels, low dams and stones, in tiles. */
  gardens: async (files: Files) => {
    const { grove, ground } = await town(files);
    const tiles = drawGardens(grove, (x, z) => ground.at(x, z));
    return [tiles, tiles.flatMap(({ shape }) => buffersOf(shape))] satisfies Done;
  },
  /** Kerbs, lamps and islands of the main roads, in tiles. */
  road: async (files: Files) => {
    const [{ ground, houses, grove }, outer, { streets: all, islands }] = await Promise.all([
      town(files),
      quarters(files),
      streets(files),
    ]);
    const rings = [...houses, ...outer].map(({ ring }) => ring);
    const { plants } = grove;
    const tiles = drawRoad({ streets: all, islands, ground, houses: rings, plants });
    return [
      tiles,
      tiles.flatMap(({ kerbs, lamps }) => [...buffersOf(kerbs), ...buffersOf(lamps)]),
    ] satisfies Done;
  },
  /** The heights below which nothing can be seen through. */
  roofs: async (files: Files) => {
    const [{ ground, houses }, outer] = await Promise.all([town(files), quarters(files)]);
    const roofs = roofsOf(ZONES.around, (x, z) => ground.at(x, z), [...houses, ...outer]);
    return [roofs, [roofs.heights.buffer]] satisfies Done;
  },
  /** What stands in the way of a visitor, and the floors beside the ground. */
  obstacles: async (files: Files) => {
    const [all, outer, roads, { landmarks }] = await Promise.all([
      town(files),
      quarters(files),
      streets(files),
      facts(files),
    ]);
    return [obstaclesOf(all, outer, roads, landmarks), []] satisfies Done;
  },
  /** Shade, sky and sunlit ground of a zone. */
  light: async ({ zone, preset, files }: { zone: Zone; preset: Preset; files: Files }) => {
    if (!prepared.has(zone))
      prepared.set(
        zone,
        Promise.all([town(files), quarters(files)]).then(([all, outside]) =>
          prepare(zone, all, outside),
        ),
      );
    const lit = light(await prepared.get(zone)!, towards(sunOf(preset)));
    return [lit, [lit.shade.buffer, lit.around.buffer]] satisfies Done;
  },
  /** Makes one picture with many layers from two tall ones: brightness, lean across and along, and height. */
  layers: async ({ colour, relief }: { colour: string; relief: string }) => {
    const [c, r] = await Promise.all([pointsOf(colour), pointsOf(relief)]);
    if (c.data.length !== r.data.length)
      throw new Error(`${colour} has another size than its relief`);
    const { data } = r;
    for (let i = 0; i < data.length; i += 4) {
      const height = data[i + 2]!;
      data[i + 2] = data[i + 1]!;
      data[i + 1] = data[i]!;
      data[i] = Math.round(0.3 * c.data[i]! + 0.59 * c.data[i + 1]! + 0.11 * c.data[i + 2]!);
      data[i + 3] = height;
    }
    return [{ data, side: r.side }, [data.buffer]] satisfies Done;
  },
};

/** The points of a tall picture, four numbers for each. */
async function pointsOf(address: string) {
  const picture = await createImageBitmap(await (await load(address)).blob(), {
    colorSpaceConversion: "none",
    premultiplyAlpha: "none",
  });
  const page = new OffscreenCanvas(picture.width, picture.height);
  const to = page.getContext("2d", { willReadFrequently: true })!;
  to.drawImage(picture, 0, 0);
  const { data, width, height } = to.getImageData(0, 0, picture.width, picture.height);
  if (height !== width * LAYERS.length) throw new Error(`${address} has the wrong size`);
  return { data: new Uint8Array(data.buffer), side: width };
}

export type Jobs = typeof jobs;
export interface Order {
  id: number;
  job: keyof Jobs;
  with: unknown;
}
export type Answer = { id: number } & ({ done: unknown } | { failed: string });

/** The lines a worker and the page both use, without the types of a worker in the page. */
const line = globalThis as unknown as {
  onmessage: (event: MessageEvent<Order>) => void;
  postMessage: (answer: Answer, give: Transferable[]) => void;
};

line.onmessage = ({ data: { id, job, with: input } }) => {
  const run = jobs[job] as (input: unknown) => Done | Promise<Done>;
  Promise.resolve()
    .then(() => run(input))
    .then(
      ([done, give]) => line.postMessage({ id, done }, give),
      (error: unknown) => line.postMessage({ id, failed: String(error) }, []),
    );
};
