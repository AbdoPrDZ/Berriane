// Makes the files of `ui/public/assets/` from the collected maps. Needs `assets/download/`:
//   npm run geo

import {
  areaOf,
  centreOf,
  distance,
  inside,
  nearestOn,
  pointsOn,
  type Point,
} from "../ui/src/core/shapes.ts";
import { packHouses, packQuarters } from "../ui/src/core/houses.ts";
import { StreetMap, type Street } from "../ui/src/core/streets.ts";
import {
  corrections as schema,
  landmarkDatabase,
  openLand,
  plantRules,
  quarterRules,
  type Corrections,
} from "../ui/src/data/schemas.ts";
import { CREDITS, FROM, keep, publish, readJson, squeeze } from "./lib/files.ts";
import { areaOfShapes, cut, openPlaces, streetGround } from "./geo/blocks.ts";
import { packGrove } from "../ui/src/core/plants.ts";
import { plantGrove, withGroves } from "./geo/grove.ts";
import { raise, raiseQuarters, tidied } from "./geo/heights.ts";
import { makePlots, walkedGround } from "./geo/plots.ts";
import { FATES, hullOf, localShift, makeQuarters, zoneRule, type Fate } from "./geo/quarters.ts";
import { readSites } from "./geo/sites.ts";
import { findShift, moved, readGreen, readOsm, readOutlines } from "./geo/sources.ts";
import { measureWidths, readStreets } from "./geo/streets.ts";
import { makeTerrain } from "./geo/terrain.ts";

const started = performance.now();
const say = (text: string) =>
  console.log(`${((performance.now() - started) / 1000).toFixed(1)} s  ${text}`);

const corrections = schema.parse(readJson("data/corrections.json"));
const osm = readOsm();
const ksar = ringRoad(corrections);
say(`The ring road encloses ${(areaOf(ksar) / 10_000).toFixed(1)} hectares`);

const streets = readStreets(osm, corrections, ksar);
const outlines = readOutlines();
const spots = (within: boolean) =>
  streets
    .filter(({ kind }) => kind !== "track")
    .flatMap(({ line }) => pointsOn(line, 3))
    .filter((p) => inside(p, ksar) === within && Math.hypot(p[0], p[1]) < 1500);
const shift = { ksar: findShift(outlines, spots(true)), town: findShift(outlines, spots(false)) };
say(
  `Outlines are moved by ${shift.ksar.join(", ")} m in the ksar and ${shift.town.join(", ")} m elsewhere`,
);
const placed = outlines.map((ring) =>
  moved(ring, inside(ring[0]!, ksar) ? shift.ksar : shift.town),
);

measureWidths(streets, placed);
const paths = streetGround(streets);
const blocks = cut([[ksar]], paths);
const land = openLand.parse(readJson("data/open-land.json"));
const open = openPlaces(blocks, land);
say(`${blocks.length} blocks, ${open.length} open places`);

const database = landmarkDatabase.parse(readJson("data/landmarks.json"));
const sites = readSites(database, blocks, osm.ring, streets);
const built = sites.flatMap(({ parts }) =>
  parts.flatMap(({ shape, open }) => (open ? [] : [shape])),
);
publish(
  "sites.json",
  JSON.stringify(
    Object.fromEntries(
      sites.map(({ id, parts }) => [
        id,
        parts.map(({ what, shape }) => ({
          what,
          shape: shape.map((ring) => ring.map((p) => p.map((v) => Math.round(v * 100) / 100))),
        })),
      ]),
    ),
  ),
  {
    title: "Ground of the landmarks",
    credits: [CREDITS.osm],
    from: [FROM.osm],
    changes:
      "Outlines come from the map, or are the blocks between its corrected streets. Rectangles were measured on the official plan of OPVM, on the aerial view of Esri or in photographs, as the landmark database says for each",
  },
);
const free = cut(blocks, [...open.flatMap(({ shapes }) => shapes), ...built]);
const squares = open
  .filter(({ kind }) => kind === "square" || kind === "yard" || kind === "pitch")
  .flatMap(({ shapes }) => shapes);
const round = (value: number) => Math.round(value * 10) / 10;
const { plots, passages } = makePlots(
  free,
  placed.filter(([p]) => inside(p!, ksar)),
  walkedGround(ksar, [...paths, ...squares], [...free, ...built]),
);
const share = plots.reduce((sum, { ring }) => sum + areaOf(ring), 0) / areaOfShapes(free);
say(
  `${plots.length} houses, ${plots.filter(({ real }) => real).length} with a real outline, on ${(share * 100).toFixed(0)} % of the ground between the streets; ${passages.length} passages`,
);
passages.forEach(({ line, width }, i) =>
  streets.push({
    id: `passage/${i + 1}`,
    kind: "alley",
    width,
    line,
    measured: false,
    source: "rule",
    confidence: "probable",
  } satisfies Street),
);
publish(
  "streets.json",
  JSON.stringify({
    ring: ksar.map((p) => p.map(round)),
    open: open.map((place) => ({
      ...place,
      shapes: place.shapes.map((shape) => shape.map((ring) => ring.map((p) => p.map(round)))),
    })),
    wadis: land.wadis.map(({ id, width, line }) => ({ id, width, line })),
    islands: corrections.streets.islands.map(({ at, radius }) => ({ at, radius })),
    streets: streets.map((street) => ({ ...street, line: street.line.map((p) => p.map(round)) })),
  }),
  {
    title: "Streets",
    credits: [CREDITS.osm, CREDITS.microsoft, CREDITS.sentinel],
    from: [FROM.osm, FROM.microsoft, FROM.sentinel],
    changes:
      "The wadi beds were read from the satellite picture. Alleys that the map does not have were added. Their junctions and widths were measured on the official plan of OPVM, and for a few on the aerial view of Esri. Other widths were measured between the outlines of houses. Passages to houses that no street reaches were added by rule",
  },
);
const map = new StreetMap(streets);
say(
  `${streets.length} streets, ${streets.filter(({ measured }) => measured).length} with a measured width`,
);

const rules = plantRules.parse(readJson("data/plants.json"));
const { green } = await readGreen(rules.notGreen);
const levelled = new Set(land.open.filter(({ level }) => level).map(({ id }) => id));
const ground = await makeTerrain(
  placed,
  ksar,
  { green, planted: withGroves(green, rules.dense) },
  map,
  open
    .filter(({ id, kind }) => kind === "square" || kind === "pitch" || levelled.has(id))
    .flatMap(({ shapes }) => shapes.map(([ring]) => ring!)),
  land.wadis,
  corrections.terraces,
);
publish("buildings.bin", squeeze(packHouses(raise(tidied(plots), ground, corrections))), {
  title: "Houses of the ksar",
  credits: [CREDITS.osm, CREDITS.microsoft, CREDITS.copernicus],
  from: [FROM.osm, FROM.microsoft, FROM.copernicus],
  changes:
    "The ground between the streets was divided along the outlines of real houses, and by rule where there are none. Heights follow a rule",
});

const quarters = quarterRules.parse(readJson("data/quarters.json"));
const siteGrounds = sites.map(({ parts }) => hullOf(parts.flatMap(({ shape }) => shape[0]!)));
const { plots: rows, fates } = makeQuarters({
  outlines,
  shift: localShift(outlines, streets, shift.town),
  ksar,
  streets,
  map,
  landmarks: siteGrounds.filter((ring) => !inside(centreOf(ring), ksar)),
  compounds: osm.ways
    .filter(({ tags }) => tags?.amenity && tags.amenity !== "fuel")
    .map(osm.ringOf)
    .filter((ring) => ring.length > 2 && !inside(ring[0]!, ksar)),
  wadis: land.wadis,
  known: {
    whole: new Set(quarters.whole.map(({ ms }) => ms)),
    open: (id, [x, z]) =>
      quarters.open.some(({ ms }) => ms === id) ||
      quarters.openBoxes.some(
        ({ box }) => x > box[0]! && z > box[1]! && x < box[2]! && z < box[3]!,
      ),
  },
  full: quarters.full.at,
  bare: quarters.openBoxes.map(({ box }) => {
    const [west, north, east, south] = box as [number, number, number, number];
    return [
      [west, north],
      [east, north],
      [east, south],
      [west, south],
    ];
  }),
});
const town = raiseQuarters(tidied(rows), ground, map, zoneRule(quarters.zones, siteGrounds));
publish("quarters.bin", squeeze(packQuarters(town)), {
  title: "Houses outside the ksar",
  credits: [CREDITS.osm, CREDITS.microsoft, CREDITS.copernicus],
  from: [FROM.osm, FROM.microsoft, FROM.copernicus],
  changes:
    "The outlines were moved to fit the streets. Where whole houses are missing between them, the ground of the row was divided into plots by rule. Heights follow a rule",
});
const left = (fate: Fate) => fates.flatMap((one, id) => (one === fate ? [id] : []));
const drawn = ["house", "row", "hall"] as const;
keep("data/outlines.json", {
  about:
    "Made by `npm run geo`. What became of each found outline of a building. The numbers are its place, counted from 0, in maps/ms_building_footprints_berriane.json. All that are not named here are drawn outside the ksar.",
  total: fates.length,
  drawn: Object.fromEntries(
    drawn.map((fate) => [fate, { means: FATES[fate], count: left(fate).length }]),
  ),
  left: Object.fromEntries(
    (Object.keys(FATES) as Fate[])
      .filter((fate) => !(drawn as readonly Fate[]).includes(fate))
      .map((fate) => [fate, { reason: FATES[fate], outlines: left(fate) }]),
  ),
});
say(
  `${town.length} houses outside the ksar, ${town.filter(({ sure }) => sure).length} with a real outline, ${town.filter(({ zone }) => zone === "fronts").length} with a front; ${fates.filter((fate) => !(drawn as readonly Fate[]).includes(fate)).length} outlines are not drawn there`,
);

const grove = plantGrove({
  green,
  ground,
  streets: map,
  wadis: land.wadis,
  built: [
    ...placed,
    ...plots.map(({ ring }) => ring),
    ...town.map(({ ring }) => ring),
    ...built.map(([ring]) => ring!),
    ...open
      .filter(({ kind }) => kind !== "garden")
      .flatMap(({ shapes }) => shapes.map(([ring]) => ring!)),
  ],
  ksar,
  gardens: open
    .filter(({ kind }) => kind === "garden")
    .flatMap(({ shapes }) => shapes.map(([ring]) => ring!)),
  rules,
});
publish("plants.bin", squeeze(packGrove(grove)), {
  title: "Palms, garden walls and wells",
  credits: [CREDITS.sentinel, CREDITS.osm, CREDITS.microsoft],
  from: [FROM.sentinel, FROM.osm, FROM.microsoft],
  changes:
    "Palms were planted by rule where the satellite picture is green. Single palms, walls, wells, channels, weirs and stones are approximations",
});
say(
  `${grove.plants.length} plants, ${grove.walls.length} garden walls, ${grove.wells.length} wells, ${grove.channels.length} channels, ${grove.weirs.length} weirs, ${grove.stones.length} stones`,
);
say("Done");

/** The outline of the ksar, along the middle of the ring road. */
function ringRoad({ ring }: Corrections): Point[] {
  const outline: Point[] = [];
  for (const { way, from, to } of ring.pieces) {
    const line = osm.lineOf(osm.ways.find(({ id }) => id === way)!);
    const spot = (p: Point) => {
      let best = { far: Infinity, at: p, part: 0 };
      for (let i = 1; i < line.length; i++) {
        const { at, far } = nearestOn(p, line[i - 1]!, line[i]!);
        if (far < best.far) best = { far, at, part: i };
      }
      return best;
    };
    const [a, b] = [spot(from), spot(to)];
    const between =
      a.part <= b.part ? line.slice(a.part, b.part) : line.slice(b.part, a.part).reverse();
    outline.push(a.at, ...between, b.at);
  }
  return outline.filter((p, i) => distance(p, outline.at(i - 1)!) > 0.5);
}
