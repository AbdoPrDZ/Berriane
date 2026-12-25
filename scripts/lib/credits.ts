import type { AssetRecords, CreditFile } from "../../src/data/schemas.ts";

/** What a published file is for a visitor. The names are in data/texts/, under `works`. */
const WORKS: [RegExp, string][] = [
  [/^(buildings|quarters)\.bin$/, "houses"],
  [/^streets\.json$/, "streets"],
  [/^(sites|landmarks)\.json$/, "grounds"],
  [/^terrain\.bin$/, "heights"],
  [/^plants\.bin$/, "plants"],
  [/^textures\/land\.webp$/, "land"],
  [/^textures\//, "surfaces"],
  [/^figure\.glb$/, "movements"],
  [/^photos\//, "photographs"],
  [/^fonts\//, "letters"],
];

/** Everybody whose work is part of the page, once for each licence. */
export function makeCredits({ files }: AssetRecords): CreditFile {
  const credits = new Map<string, CreditFile[number]>();
  for (const { file, credits: from } of files)
    for (const { author, source, licence } of from) {
      if (author === "This project") continue;
      const work = WORKS.find(([name]) => name.test(file))?.[1];
      if (!work) throw new Error(`${file} needs a line in scripts/lib/credits.ts`);
      const key = `${author} ${licence}`;
      const one = credits.get(key) ?? { author, licence, sources: [], works: [] };
      if (!one.sources.includes(source)) one.sources.push(source);
      if (!one.works.includes(work)) one.works.push(work);
      credits.set(key, one);
    }
  // What everything stands on comes first.
  return [...credits.values()].sort((a, b) => b.works.length - a.works.length);
}
