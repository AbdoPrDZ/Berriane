// The photographs and models that people send: checked, kept in a folder under names of our own, given out, removed.

import { randomUUID } from "node:crypto";
import { createReadStream } from "node:fs";
import { mkdir, open, rename, rm, stat, statfs } from "node:fs/promises";
import { join } from "node:path";
import { PHOTO_LIMITS, type FileOf, type NewFile } from "../ui/src/data/contribution.ts";
import { checkModel } from "../ui/src/data/glb.ts";
import type { Database } from "./database.ts";
import { cleanJpeg } from "./jpeg.ts";
import { Refused } from "./refusal.ts";
import { hashSecret, makeSecret } from "./secrets.ts";

const GB = 1024 ** 3;
/** The disk also holds the database, so it never becomes quite full. */
const LEAST_FREE = GB;
const ENDING = { photo: "jpg", model: "glb" } as const;
export const TYPE = { photo: "image/jpeg", model: "model/gltf-binary" } as const;
type KindOfFile = FileOf["kind"];

export interface Store {
  folder: string;
  limitGB: number;
}

const pathOf = ({ folder }: Store, id: string, kind: KindOfFile) =>
  join(folder, `${id}.${ENDING[kind]}`);

/** Says at the start of the server that the folder works, and not when somebody sends the first photograph. */
export async function prepare({ folder }: Store) {
  await mkdir(folder, { recursive: true });
  const test = join(folder, `${randomUUID()}.test`);
  await (await open(test, "wx")).close();
  await rm(test);
}

function checked(kind: KindOfFile, file: Uint8Array): { bytes: Uint8Array; about: object } {
  if (kind === "model") {
    const { problems, warnings, model } = checkModel(file);
    if (problems.length > 0) throw new Refused("file");
    return { bytes: file, about: { warnings, model } };
  }
  const photo = cleanJpeg(file);
  if (!photo) throw new Refused("file");
  // The page makes them smaller. A little more is no reason to refuse one.
  if (Math.max(...photo.size) > PHOTO_LIMITS.points * 2) throw new Refused("large");
  return { bytes: photo.bytes, about: { size: photo.size } };
}

/** Takes one file. It is thrown away after a day unless it is put into a contribution. */
export async function takeFile(
  sql: Database,
  store: Store,
  kind: KindOfFile,
  file: Uint8Array,
): Promise<NewFile> {
  const { bytes, about } = checked(kind, file);
  const [used] = await sql<{ sum: string }[]>`select coalesce(sum(bytes), 0) as sum from files`;
  const { bavail, bsize } = await statfs(store.folder);
  if (Number(used!.sum) + bytes.length > store.limitGB * GB || bavail * bsize < LEAST_FREE)
    throw new Refused("full");
  const id = randomUUID();
  const path = pathOf(store, id, kind);
  // Under another name until it is complete.
  const half = `${path}.part`;
  try {
    const to = await open(half, "wx", 0o600);
    try {
      await to.writeFile(bytes);
      await to.sync();
    } finally {
      await to.close();
    }
    await rename(half, path);
    const secret = makeSecret();
    await sql`insert into files (id, secret, kind, bytes, about)
      values (${id}, ${hashSecret(secret)}, ${kind}, ${bytes.length}, ${sql.json(about)})`;
    return { secret };
  } catch (error) {
    await rm(half, { force: true });
    await rm(path, { force: true });
    throw error;
  }
}

/** The file, for somebody who may see it. */
export async function readFile(store: Store, id: string, kind: KindOfFile) {
  const path = pathOf(store, id, kind);
  const found = await stat(path).catch(() => undefined);
  if (!found) throw new Refused("missing");
  return { stream: createReadStream(path), bytes: found.size };
}

/** First from the list and then from the disk, so nothing in the list is ever missing. */
export async function removeFiles(
  store: Store,
  removed: readonly { id: string; kind: KindOfFile }[],
) {
  await Promise.all(removed.map(({ id, kind }) => rm(pathOf(store, id, kind), { force: true })));
}

/** Files that nobody sent off. */
export async function forgetFiles(sql: Database, store: Store) {
  const gone = await sql<{ id: string; kind: KindOfFile }[]>`delete from files
    where contribution is null and created_at < now() - interval '1 day' returning id, kind`;
  await removeFiles(store, gone);
}
