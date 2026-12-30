// The photographs and models that people send: checked, made small, kept in a folder under names of our own, given out, removed.

import { randomUUID } from "node:crypto";
import { createReadStream } from "node:fs";
import { mkdir, open, readFile as readAll, rename, rm, stat, statfs } from "node:fs/promises";
import { join } from "node:path";
import type { Readable } from "node:stream";
import { createGunzip } from "node:zlib";
import { PHOTO_LIMITS, type FileOf, type NewFile } from "../ui/src/data/contribution.ts";
import { checkModel } from "../ui/src/data/glb.ts";
import { FULL_DISK } from "../ui/src/data/public.ts";
import type { Database } from "./database.ts";
import { cleanJpeg } from "./jpeg.ts";
import { packPhoto, unzip, zip } from "./pack.ts";
import { Refused } from "./refusal.ts";
import { hashSecret, makeSecret } from "./secrets.ts";

const GB = 1024 ** 3;
/** The disk also holds the database, so it never becomes quite full. */
const LEAST_FREE = GB;
type KindOfFile = FileOf["kind"];
/** How a file is kept: the whole one, and for photographs a small one. Those of the first version are not packed. */
const FORMS = {
  photo: { ending: "webp", type: "image/webp" },
  small: { ending: "small.webp", type: "image/webp" },
  model: { ending: "glb.gz", type: "model/gltf-binary" },
  oldPhoto: { ending: "jpg", type: "image/jpeg" },
  oldModel: { ending: "glb", type: "model/gltf-binary" },
} as const;
type Form = keyof typeof FORMS;
const formOf = (kind: KindOfFile, isPacked: boolean): Form =>
  isPacked ? kind : kind === "photo" ? "oldPhoto" : "oldModel";

export interface Store {
  folder: string;
  limitGB: number;
}

const pathOf = ({ folder }: Store, id: string, form: Form) =>
  join(folder, `${id}.${FORMS[form].ending}`);

/** Says at the start of the server that the folder works, and not when somebody sends the first photograph. */
export async function prepare({ folder }: Store) {
  await mkdir(folder, { recursive: true });
  const test = join(folder, `${randomUUID()}.test`);
  await (await open(test, "wx")).close();
  await rm(test);
}

interface Packed {
  parts: Partial<Record<Form, Buffer>>;
  about: object;
}
async function pack(kind: KindOfFile, file: Uint8Array): Promise<Packed> {
  if (kind === "model") {
    const { problems, warnings, model } = checkModel(file);
    if (problems.length > 0) throw new Refused("file");
    return { parts: { model: await zip(file) }, about: { warnings, model } };
  }
  const photo = cleanJpeg(file);
  if (!photo) throw new Refused("file");
  // The page makes them smaller. A little more is no reason to refuse one.
  if (Math.max(...photo.size) > PHOTO_LIMITS.points * 2) throw new Refused("large");
  const { whole, small, size } = await packPhoto(photo.bytes);
  return { parts: { photo: whole, small }, about: { size } };
}
const bytesOf = ({ parts }: Packed) =>
  Object.values(parts).reduce((sum, part) => sum + part.length, 0);

/** Writes all parts of a file, or none. */
async function write(store: Store, id: string, { parts }: Packed) {
  try {
    for (const [form, bytes] of Object.entries(parts)) {
      const path = pathOf(store, id, form as Form);
      // Under another name until it is complete.
      const to = await open(`${path}.part`, "w", 0o600);
      try {
        await to.writeFile(bytes);
        await to.sync();
      } finally {
        await to.close();
      }
      await rename(`${path}.part`, path);
    }
  } catch (error) {
    await erase(store, id, Object.keys(parts) as Form[]);
    throw error;
  }
}
async function erase(store: Store, id: string, forms = Object.keys(FORMS) as Form[]) {
  for (const form of forms)
    for (const end of ["", ".part"]) await rm(`${pathOf(store, id, form)}${end}`, { force: true });
}

/** How full the disk is, counted like `df`: what only the system may use is not free. */
export async function diskOf({ folder }: Store) {
  const { blocks, bfree, bavail, bsize } = await statfs(folder);
  const used = (blocks - bfree) * bsize;
  const free = bavail * bsize;
  const share = (100 * used) / (used + free);
  return {
    total: blocks * bsize,
    used,
    percent: Math.floor(share),
    isFull: share >= FULL_DISK || free < LEAST_FREE,
  };
}
/** Whether this many bytes more may be kept. */
export async function hasRoom(sql: Database, store: Store, bytes = 0) {
  const [kept] = await sql<{ sum: string }[]>`select coalesce(sum(bytes), 0) as sum from files`;
  return Number(kept!.sum) + bytes < store.limitGB * GB && !(await diskOf(store)).isFull;
}

/** Takes one file. It is thrown away after a day unless it is put into a contribution. */
export async function takeFile(
  sql: Database,
  store: Store,
  kind: KindOfFile,
  file: Uint8Array,
): Promise<NewFile> {
  const packed = await pack(kind, file);
  const bytes = bytesOf(packed);
  if (!(await hasRoom(sql, store, bytes))) throw new Refused("full");
  const id = randomUUID();
  await write(store, id, packed);
  try {
    const secret = makeSecret();
    await sql`insert into files (id, secret, kind, bytes, about, packed)
      values (${id}, ${hashSecret(secret)}, ${kind}, ${bytes}, ${sql.json(packed.about)}, true)`;
    return { secret };
  } catch (error) {
    await erase(store, id);
    throw error;
  }
}

/**
 * Packs the files of the first version, one after the other, while the server already works. What cannot be packed stays as it is.
 * Gives how many were packed, and how many were not.
 */
export async function packOld(sql: Database, store: Store) {
  const old = await sql<
    { id: string; kind: KindOfFile }[]
  >`select id, kind from files where not packed`;
  let done = 0;
  for (const { id, kind } of old)
    try {
      const before = formOf(kind, false);
      const packed = await pack(kind, await readAll(pathOf(store, id, before)));
      await write(store, id, packed);
      const [row] = await sql`update files set packed = true, bytes = ${bytesOf(packed)},
        about = ${sql.json(packed.about)}
        where id = ${id} returning id`;
      // Somebody may have removed it in the meantime. Then nothing of it may stay.
      await erase(store, id, row ? [before] : undefined);
      done++;
    } catch {
      // Its old form is still there and is still given out.
    }
  return { done, left: old.length - done };
}

interface Given {
  stream: Readable;
  type: string;
  /** Only what is sent as it lies on the disk has a length that is known before. */
  bytes?: number;
  zipped: boolean;
}
/** The file, for somebody who may see it. A small photograph for lists, and models zipped, if the browser takes that. */
export async function readFile(
  store: Store,
  { id, kind, packed }: { id: string; kind: KindOfFile; packed: boolean },
  { small = false, takesZip = false } = {},
): Promise<Given> {
  // One that is not packed yet has no small one.
  const form = small && kind === "photo" && packed ? "small" : formOf(kind, packed);
  const path = pathOf(store, id, form);
  const found = await stat(path).catch(() => undefined);
  if (!found) throw new Refused("missing");
  const { type } = FORMS[form];
  const file = createReadStream(path);
  if (form !== "model" || takesZip)
    return { stream: file, type, bytes: found.size, zipped: form === "model" };
  const whole = createGunzip();
  file.on("error", (error) => whole.destroy(error));
  return { stream: file.pipe(whole), type, zipped: false };
}

/** A whole model, for the town. */
export async function modelFile(
  store: Store,
  { id, packed }: { id: string; packed: boolean },
): Promise<Buffer> {
  const file = await readAll(pathOf(store, id, formOf("model", packed))).catch(() => {
    throw new Refused("missing");
  });
  return packed ? unzip(file) : file;
}

/** First from the list and then from the disk, so nothing in the list is ever missing. */
export async function removeFiles(store: Store, removed: readonly { id: string }[]) {
  await Promise.all(removed.map(({ id }) => erase(store, id)));
}

/** Files that nobody sent off. */
export async function forgetFiles(sql: Database, store: Store) {
  const gone = await sql<{ id: string }[]>`delete from files
    where contribution is null and created_at < now() - interval '1 day' returning id`;
  await removeFiles(store, gone);
}
