// Checks the hand-written data and the made files: their form, their ids, their sources and their places.

import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { z } from "zod";
import { toPlace } from "../../ui/src/core/place.ts";
import {
  corrections,
  creditFile,
  landmarkDatabase,
  landmarkFile,
  openLand,
  outlineList,
  photoRecords,
  pictureList,
  plantRules,
  quarterRules,
  streetFile,
  textFile,
  viewList,
} from "../../ui/src/data/schemas.ts";

/** Metres from the middle of the ksar. No place of the town is further away. */
const AREA = 4200;
const LANGUAGES = ["en", "fr", "ar"] as const;

export function checkData(root: string) {
  const problems: string[] = [];
  const notes: string[] = [];
  const read = <Schema extends z.ZodType>(file: string, schema: Schema) => {
    const path = join(root, file);
    if (!existsSync(path)) {
      problems.push(`${file} does not exist`);
      return undefined;
    }
    const result = schema.safeParse(JSON.parse(readFileSync(path, "utf8")));
    if (result.success) return result.data;
    for (const { path: where, message } of result.error.issues.slice(0, 8))
      problems.push(`${file}, ${where.join(".")}: ${message}`);
    return undefined;
  };

  const downloads = join(root, "assets/download");
  const collected = existsSync(downloads);
  if (!collected)
    notes.push("assets/download/ does not exist, so the pictures were not looked for");

  const database = read("data/landmarks.json", landmarkDatabase);
  const sources = new Set(Object.keys(database?.sources ?? {}));
  const ids = new Set<string>();
  for (const { id, position, history, photos, sources: more } of database?.landmarks ?? []) {
    if (ids.has(id)) problems.push(`Two landmarks have the id ${id}`);
    ids.add(id);
    const { lat, lon, confidence } = position;
    if ((lat === null) !== (lon === null)) problems.push(`${id} has half a place`);
    if (lat !== null && lon !== null) {
      const { x, z } = toPlace(lat, lon);
      if (Math.max(Math.abs(x), Math.abs(z)) > AREA) problems.push(`${id} lies outside the town`);
      if (confidence === "unknown") problems.push(`${id} has a place, but it counts as unknown`);
    }
    for (const source of [...history.map((one) => one.source), ...more])
      for (const one of source.split(/,\s*/))
        if (!sources.has(one)) problems.push(`${id} names the source ${one}, which is not listed`);
    if (collected)
      for (const photo of photos)
        if (!existsSync(join(downloads, photo)))
          problems.push(`${id} names ${photo}, which is gone`);
  }

  const fixes = read("data/corrections.json", corrections);
  for (const { line, source, reason } of fixes?.streets.add ?? []) {
    if (!sources.has(source))
      problems.push(`An added street names the source ${source}: ${reason}`);
    if (line.some(([x, z]) => Math.max(Math.abs(x), Math.abs(z)) > AREA))
      problems.push(`An added street lies outside the town: ${line.join(" ")}`);
  }

  const pictures = read("data/photos.json", photoRecords);
  const shown = new Set<string>();
  for (const { id, file, use, why, from, marks = [], size } of pictures?.photos ?? []) {
    if (shown.has(id)) problems.push(`Two photographs have the id ${id}`);
    shown.add(id);
    if (collected && !existsSync(join(downloads, file)))
      problems.push(`${id} names ${file}, which is gone`);
    if (use === "look" && !why) problems.push(`${id} does not say why it is for looking only`);
    if (use === "measure" && (!from || marks.length < 5))
      problems.push(`${id} has too few marks to measure with`);
    for (const { what, at, hill, seen, source } of marks) {
      if (!at === !hill) problems.push(`${id}, "${what}" needs a place or a hill`);
      if (seen.some((value, i) => value < 0 || value > size[i]!))
        problems.push(`${id}, "${what}" lies outside the picture`);
      if (!sources.has(source))
        problems.push(`${id} names the source ${source}, which is not listed`);
    }
  }

  const land = read("data/open-land.json", openLand);
  for (const { id, source } of [...(land?.open ?? []), ...(land?.wadis ?? [])])
    if (!sources.has(source))
      problems.push(`${id} names the source ${source}, which is not listed`);

  const plants = read("data/plants.json", plantRules);
  const { notGreen = [], dense = [], rows = [], single = [], lines = [] } = plants ?? {};
  for (const { source } of [...notGreen, ...dense, ...rows, ...single, ...lines])
    if (!sources.has(source))
      problems.push(`The plants name the source ${source}, which is not listed`);

  const quarters = read("data/quarters.json", quarterRules);
  const outlines = read("data/outlines.json", outlineList);
  const { zones, full, whole = [], open = [], openBoxes = [] } = quarters ?? {};
  for (const { source } of [...(full ? [full] : []), ...whole, ...open, ...openBoxes])
    if (!sources.has(source))
      problems.push(`The quarters name the source ${source}, which is not listed`);
  for (const at of [...(full?.at ?? []), ...(zones?.changes ?? []).map((one) => one.at)])
    if (Math.max(Math.abs(at[0]), Math.abs(at[1])) > AREA)
      problems.push(`A place of the quarters lies outside the town: ${at.join(", ")}`);
  if (outlines) {
    const { total, drawn, left } = outlines;
    const listed = [...whole, ...open].map(({ ms }) => ms);
    if (new Set(listed).size !== listed.length)
      problems.push("data/quarters.json names an outline twice");
    if (listed.some((ms) => ms >= total))
      problems.push(`data/quarters.json names an outline that is not one of the ${total}`);
    const out = Object.values(left).flatMap((one) => one.outlines);
    const count = Object.values(drawn).reduce((sum, one) => sum + one.count, out.length);
    if (count !== total || new Set(out).size !== out.length || out.some((ms) => ms >= total))
      problems.push("data/outlines.json does not tell what became of each outline once");
    const gone = new Set(out);
    for (const { ms } of whole)
      if (gone.has(ms)) problems.push(`The large building ${ms} is not drawn: run npm run geo`);
    for (const { ms } of open)
      if (!gone.has(ms)) problems.push(`The outline ${ms} is still drawn: run npm run geo`);
  }

  // What a visitor reads. The first language is the one the others are compared with.
  const chosen = read("data/pictures.json", pictureList);
  const credits = read("ui/public/assets/credits.json", creditFile);
  const views = read("data/views.json", viewList);
  for (const { landmark } of views?.opening.names ?? [])
    if (!ids.has(landmark))
      problems.push(`The opening flight names ${landmark}, which is no landmark`);
  const texts = LANGUAGES.map((language) => read(`data/texts/${language}.json`, textFile));
  const shownPlaces = (database?.landmarks ?? []).filter(({ model }) => model !== "not shown");
  const same = (where: string, found: Iterable<string>, wanted: Iterable<string>) => {
    const [a, b] = [new Set(found), new Set(wanted)];
    for (const key of b) if (!a.has(key)) problems.push(`${where} has nothing about "${key}"`);
    for (const key of a)
      if (!b.has(key)) problems.push(`${where} has "${key}", which nobody needs`);
  };
  texts.forEach((all, i) => {
    if (!all) return;
    const file = `data/texts/${LANGUAGES[i]}.json`;
    same(file, Object.keys(all.ui), Object.keys(texts[0]?.ui ?? {}));
    same(`${file}, account`, Object.keys(all.account), Object.keys(texts[0]?.account ?? {}));
    same(
      `${file}, categories`,
      Object.keys(all.categories),
      shownPlaces.map(({ category }) => category),
    );
    same(
      `${file}, views`,
      Object.keys(all.views),
      (views?.best ?? []).map(({ id }) => id),
    );
    same(`${file}, sources`, Object.keys(all.sources), sources);
    same(
      `${file}, pictures`,
      Object.keys(all.pictures),
      (chosen?.pictures ?? []).map(({ id }) => id),
    );
    same(
      `${file}, works`,
      Object.keys(all.works),
      (credits ?? []).flatMap(({ works }) => works),
    );
    same(
      `${file}, landmarks`,
      Object.keys(all.landmarks),
      shownPlaces.map(({ id }) => id),
    );
    if (all.about.length !== texts[0]?.about.length)
      problems.push(`${file} has another number of parts in "about"`);
    for (const { id, history, uncertain, appearance } of shownPlaces) {
      const told = all.landmarks[id];
      if (!told) continue;
      if (told.history.length !== history.length)
        problems.push(`${file} tells the history of ${id} in ${told.history.length} parts`);
      if (told.uncertain.length !== uncertain.length)
        problems.push(`${file} has ${told.uncertain.length} uncertain parts of ${id}`);
      if (!told.past !== !appearance.past)
        problems.push(`${file} and the database do not agree about the past of ${id}`);
    }
  });
  for (const { id, landmarks } of chosen?.pictures ?? [])
    for (const one of landmarks)
      if (!ids.has(one)) problems.push(`The picture ${id} belongs to ${one}, which is no landmark`);
  // The places and views are compared by the tests, which know the models.
  const facts = read("ui/public/assets/landmarks.json", landmarkFile);
  const names = (
    list: { id: string; name: { ar: string; fr: string; en: string }; category: string }[],
  ) =>
    JSON.stringify(list.map(({ id, name, category }) => [id, name.ar, name.fr, name.en, category]));
  if (facts && names(facts.landmarks) !== names(shownPlaces))
    problems.push("ui/public/assets/landmarks.json is old: run npm run facts");

  const made = read("ui/public/assets/streets.json", streetFile);
  if (made && new Set(made.streets.map(({ id }) => id)).size !== made.streets.length)
    problems.push("Two streets have the same id");

  return {
    problems,
    notes,
    checked: { landmarks: ids.size, streets: made?.streets.length ?? 0, photographs: shown.size },
  };
}
