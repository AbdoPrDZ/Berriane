// Keeps files that may not be published out of the application. `assets/download/INDEX.md` says what may ship.
// A download ships only if its line says so. Everything else counts as "Reference only", whatever its line says.

import { createHash } from "node:crypto";
import { createReadStream, existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { pipeline } from "node:stream/promises";
import { assetRecords, referenceOnly, type ReferenceOnly } from "../../ui/src/data/schemas.ts";

export interface Folders {
  /** `assets/download/`. It is not in Git, so a clean copy does not have it. */
  downloads: string;
  /** `ui/public/`. */
  site: string;
  /** `dist/`. */
  build: string;
  /** `data/`. */
  data: string;
}

interface Line {
  matches: RegExp;
  path: string;
  mayShip: boolean;
}

/** The lines of the tables in `INDEX.md`. A path may end with `/` for a folder, or have `*` in it. */
export function readIndex(markdown: string): Line[] {
  return markdown.split("\n").flatMap((row) => {
    if (!row.startsWith("| `")) return [];
    const cells = row.split("|");
    const mayShip = /^May ship\b/.test(cells.at(-2)!.trim());
    let folder = "";
    return [...cells[1]!.matchAll(/`([^`]+)`/g)].map(([, name]) => {
      // The second file of a line is written without its folder.
      const path = name!.includes("/") ? name! : folder + name!;
      folder = path.slice(0, path.lastIndexOf("/") + 1);
      const pattern = path
        .replace(/[.+?^${}()|[\]\\]/g, "\\$&")
        .replaceAll("*", ".*")
        .replace(/\/$/, "/.*");
      return { matches: new RegExp(`^${pattern}$`), path, mayShip };
    });
  });
}

/** Every file in a folder, with `/` between the names. */
export function filesIn(folder: string): string[] {
  if (!existsSync(folder)) return [];
  return readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name).slice(folder.length + 1))
    .map((path) => path.replaceAll("\\", "/"))
    .sort();
}

async function sha256(file: string): Promise<string> {
  const hash = createHash("sha256");
  await pipeline(createReadStream(file), hash);
  return hash.digest("hex");
}

/** What the index says about each download. */
function judge(downloads: string) {
  const lines = readIndex(readFileSync(join(downloads, "INDEX.md"), "utf8"));
  const free = new Set<string>();
  const banned: string[] = [];
  const problems: string[] = [];
  for (const path of filesIn(downloads)) {
    if (path === "INDEX.md") continue;
    const about = lines.filter(({ matches }) => matches.test(path));
    if (about.length === 0) problems.push(`assets/download/${path} has no line in INDEX.md`);
    if (about.length > 0 && about.every(({ mayShip }) => mayShip)) free.add(path);
    else banned.push(path);
  }
  return { free, banned, problems };
}

/** Makes the content of `data/reference-only.json` again. */
export async function listReferenceOnly(
  downloads: string,
): Promise<{ list: ReferenceOnly; problems: string[] }> {
  const { banned, problems } = judge(downloads);
  const files: ReferenceOnly["files"] = [];
  for (const path of banned) {
    const file = join(downloads, path);
    files.push({ path, bytes: statSync(file).size, sha256: await sha256(file) });
  }
  return {
    list: {
      about:
        "Downloads that may be looked at, but never published. Made by: npm run check:sources -- --update",
      files,
    },
    problems,
  };
}

const json = (file: string): unknown => JSON.parse(readFileSync(file, "utf8"));

/** Looks for everything that must not be published. `notes` tell what could not be checked. */
export async function checkSources({ downloads, site, build, data }: Folders) {
  const problems: string[] = [];
  const notes: string[] = [];
  const list = referenceOnly.parse(json(join(data, "reference-only.json"))).files;
  const records = assetRecords.parse(json(join(data, "assets.json"))).files;

  // 1. The content of a forbidden file, under any name.
  const sizes = new Set(list.map(({ bytes }) => bytes));
  const forbidden = new Map(list.map((one) => [one.sha256, one.path]));
  for (const [name, folder] of [
    ["ui/public", site],
    ["dist", build],
  ] as const) {
    if (!existsSync(folder)) notes.push(`${name}/ does not exist, so it was not checked`);
    for (const path of filesIn(folder)) {
      const file = join(folder, path);
      if (!sizes.has(statSync(file).size)) continue;
      const same = forbidden.get(await sha256(file));
      if (same)
        problems.push(`${name}/${path} is assets/download/${same}, which may not be published`);
    }
  }

  // 2. Every published file has a record, and every record has a file.
  const published = new Set(filesIn(join(site, "assets")));
  const recorded = new Set<string>();
  for (const { file } of records) {
    if (recorded.has(file)) problems.push(`data/assets.json has two records of ${file}`);
    recorded.add(file);
    if (!published.has(file)) problems.push(`data/assets.json names ${file}, which does not exist`);
  }
  for (const file of published)
    if (!recorded.has(file))
      problems.push(`ui/public/assets/${file} has no record in data/assets.json`);

  // 3. A changed copy has another content, so its record is asked what it was made from.
  const banned = new Set(list.map(({ path }) => path));
  const collected = existsSync(join(downloads, "INDEX.md")) ? judge(downloads) : undefined;
  for (const { file, from } of records)
    for (const path of from) {
      if (banned.has(path) || collected?.banned.includes(path))
        problems.push(`ui/public/assets/${file} is made from ${path}, which may not be published`);
      else if (collected && !collected.free.has(path))
        problems.push(`ui/public/assets/${file} is made from ${path}, which is not a download`);
    }

  // 4. The list still fits the downloads.
  if (collected) {
    problems.push(...collected.problems);
    const now = collected.banned.map((path) => `${path} ${statSync(join(downloads, path)).size}`);
    const then = list.map(({ path, bytes }) => `${path} ${bytes}`);
    if (now.join("\n") !== then.join("\n"))
      problems.push(
        "data/reference-only.json does not fit the downloads any more. Run: npm run check:sources -- --update",
      );
  } else notes.push("assets/download/ does not exist, so the list of data/ was used as it is");

  return { problems, notes, checked: { forbidden: list.length, published: published.size } };
}
