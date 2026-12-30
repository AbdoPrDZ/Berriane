import { readdir, writeFile } from "node:fs/promises";
import { join as inFolder } from "node:path";
import { gunzipSync, gzipSync } from "node:zlib";
import sharp from "sharp";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { ROLES } from "../../ui/src/data/account.ts";
import type { ForTeam } from "../../ui/src/data/contribution.ts";
import { forgetFiles, packOld } from "../../server/files.ts";
import { cleanJpeg } from "../../server/jpeg.ts";
import { Limit } from "../../server/limit.ts";
import { block } from "../support/glb.ts";
import { start, type Town } from "./support.ts";

let town: Town;
let photo: Buffer;
beforeAll(async () => {
  town = await start();
  photo = await sharp({
    create: { width: 60, height: 40, channels: 3, background: { r: 200, g: 120, b: 40 } },
  })
    .jpeg()
    .withExif({ IFD0: { Artist: "Somebody Secret" }, IFD3: { GPSLatitude: "32/1 49/1 0/1" } })
    .toBuffer();
});
afterAll(() => town.end());

let number = 0;
/** Another address each time, so the limits do not mix up the tests. */
const ip = () => `10.9.${Math.floor(++number / 250)}.${(number % 250) + 1}`;
const give = async (kind: "photo" | "model", body: Uint8Array, as?: string) => {
  const answer = await town.call("POST", `/files/${kind}`, { body, ip: ip(), ...(as && { as }) });
  return (answer.body as unknown as { secret: string }).secret;
};
const words = {
  kind: "photos",
  landmark: "town-hall",
  at: null,
  words: "The front, from the main road.",
  taken: "2020",
  credit: "",
  agreed: true,
  website: "",
};
const send = async (more: object, as?: string) =>
  town.call("POST", "/contributions", {
    body: { ...words, ...more },
    ip: ip(),
    ...(as && { as }),
  });
/** Each photograph also has a small one. */
const onDisk = async () => {
  const all = await readdir(town.store.folder);
  return all.filter((name) => !name.includes(".small.")).length;
};

describe("files", () => {
  test("a photograph loses what the camera hid in it, and keeps its picture", async () => {
    expect(photo.includes("Somebody Secret")).toBe(true);
    const { bytes, size } = cleanJpeg(Buffer.concat([photo, Buffer.from("<script>")]))!;
    expect(size).toEqual([60, 40]);
    expect(Buffer.from(bytes).includes("Somebody Secret")).toBe(false);
    expect(Buffer.from(bytes).includes("<script>")).toBe(false);
    const [before, after] = await Promise.all(
      [photo, bytes].map((one) => sharp(one).raw().toBuffer()),
    );
    expect(after!.equals(before!)).toBe(true);
    const stepwise = await sharp(photo).jpeg({ progressive: true }).toBuffer();
    expect(cleanJpeg(stepwise)?.size).toEqual([60, 40]);
    for (const broken of [photo.subarray(0, 200), Buffer.from("hello"), Buffer.alloc(0)])
      expect(cleanJpeg(broken)).toBeUndefined();
  });

  test("only photographs and models are taken, and nothing else stays on the disk", async () => {
    const before = await onDisk();
    const png = await sharp(photo).png().toBuffer();
    for (const [kind, body] of [
      ["photo", png],
      ["photo", block()],
      ["model", photo],
      ["model", Buffer.from("<svg onload=alert(1)>")],
    ] as const) {
      const answer = await town.call("POST", `/files/${kind}`, { body, ip: ip() });
      expect(answer).toMatchObject({ status: 400, body: { error: "file" } });
    }
    const large = Buffer.alloc(6 * 1024 * 1024 + 1);
    const answer = await town.call("POST", "/files/photo", { body: large, ip: ip() });
    expect(answer).toMatchObject({ status: 413, body: { error: "large" } });
    const page = { body: { a: 1 }, ip: ip() };
    expect((await town.call("POST", "/files/photo", page)).body.error).toBe("file");
    const foreign = { body: photo, from: "https://elsewhere.example" };
    expect((await town.call("POST", "/files/photo", foreign)).body.error).toBe("foreign");
    expect(await onDisk()).toBe(before);
  });

  test("nothing is taken when there is no room", async () => {
    const small = await start(undefined, "", 1e-7);
    const answer = await small.call("POST", "/files/model", { body: block() });
    expect(answer).toMatchObject({ status: 507, body: { error: "full" } });
    expect(await readdir(small.store.folder)).toEqual([]);
    await small.end();
  });

  test("files that nobody sent off go after a day", async () => {
    const before = await onDisk();
    const forgotten = await give("photo", photo);
    const fresh = await give("photo", photo);
    const kept = await give("photo", photo);
    expect((await send({ files: [kept] })).status).toBe(201);
    await town.sql`update files set created_at = now() - interval '2 days'`;
    await town.sql`update files set created_at = now() where id = (select id from files
      where contribution is null order by created_at limit 1)`;
    await forgetFiles(town.sql, town.store);
    expect(await onDisk()).toBe(before + 2);
    const both = await Promise.all([forgotten, fresh].map((one) => send({ files: [one] })));
    expect(both.map(({ status }) => status).sort()).toEqual([201, 404]);
  });

  test("a photograph is made small, with a smaller one for lists", async () => {
    // Something with as much in it as a wall in the sun.
    const noise = { type: "gaussian", mean: 150, sigma: 25 } as const;
    const large = await sharp({
      create: { width: 3000, height: 2000, channels: 3, background: "#c96", noise },
    })
      .blur(1.5)
      .jpeg({ quality: 88 })
      .toBuffer();
    const { session } = await town.join("sends.large", "auditor");
    const files = [await give("photo", large)];
    const { id } = (await send({ files })).body as unknown as { id: string };
    const all = await town.call("GET", "/contributions", { as: session });
    const [file] = (all.body.contributions as unknown as ForTeam[]).find(
      (one) => one.id === id,
    )!.files;
    expect(file!.about).toEqual({ size: [2560, 1707] });
    const [whole, small] = await Promise.all(
      ["", "/small"].map((end) => town.call("GET", `/files/${file!.id}${end}`, { as: session })),
    );
    expect(await sharp(whole!.bytes).metadata()).toMatchObject({ width: 2560, height: 1707 });
    expect(await sharp(small!.bytes).metadata()).toMatchObject({ width: 480, format: "webp" });
    expect(whole!.bytes.length).toBeLessThan(large.length * 0.7);
    expect(small!.bytes.length).toBeLessThan(whole!.bytes.length / 10);
    expect(file!.bytes).toBe(whole!.bytes.length + small!.bytes.length);
  });

  test("a JPEG that cannot be drawn is refused", async () => {
    const broken = Buffer.from(photo);
    // The head is right, and the tables behind it are nonsense.
    broken.fill(
      0xaa,
      broken.indexOf(Buffer.from([0xff, 0xdb])) + 5,
      broken.indexOf(Buffer.from([0xff, 0xda])) - 2,
    );
    const before = await readdir(town.store.folder);
    const answer = await town.call("POST", "/files/photo", { body: broken, ip: ip() });
    expect(answer).toMatchObject({ status: 400, body: { error: "file" } });
    expect(await readdir(town.store.folder)).toEqual(before);
  });

  test("a model travels zipped, and nothing huge hides in a small file", async () => {
    const headers = { "content-encoding": "gzip" };
    const post = (body: Uint8Array) =>
      town.call("POST", "/files/model", { body, headers, ip: ip() });
    const taken = await post(gzipSync(block()));
    expect(taken.status).toBe(201);
    const bomb = gzipSync(Buffer.alloc(200 * 1024 * 1024));
    expect((await post(bomb)).body.error).toBe("large");
    expect((await post(block())).body.error).toBe("file");
    const { session } = await town.join("looks", "auditor");
    const { secret } = taken.body as unknown as { secret: string };
    const { id } = (await send({ kind: "model", files: [secret] })).body as unknown as {
      id: string;
    };
    const [file] = await town.sql<
      { id: string }[]
    >`select id from files where contribution = ${id}`;
    const zip = await town.call("GET", `/files/${file!.id}`, {
      as: session,
      headers: { "accept-encoding": "gzip, br" },
    });
    expect(zip.headers["content-encoding"]).toBe("gzip");
    expect(gunzipSync(zip.bytes).equals(block())).toBe(true);
    const plain = await town.call("GET", `/files/${file!.id}`, { as: session });
    expect(plain.headers["content-encoding"]).toBeUndefined();
    expect(plain.bytes.equals(block())).toBe(true);
  });

  test("files of the first version are still there, and are packed once", async () => {
    const { session } = await town.join("was.early", "auditor");
    const kinds = { photo: [photo, "jpg"], model: [block(), "glb"] } as const;
    for (const [kind, [bytes, ending]] of Object.entries(kinds)) {
      const secret = await give(kind as "photo", bytes);
      const { id } = (await send({ kind: kind === "photo" ? "photos" : kind, files: [secret] }))
        .body as unknown as { id: string };
      const [file] = await town.sql<{ id: string }[]>`update files set packed = false
        where contribution = ${id} returning id`;
      await writeFile(inFolder(town.store.folder, `${file!.id}.${ending}`), bytes);
      const seen = () => town.call("GET", `/files/${file!.id}/small`, { as: session });
      expect((await seen()).bytes.equals(bytes)).toBe(true);
      expect(await packOld(town.sql, town.store)).toEqual({ done: 1, left: 0 });
      expect(await packOld(town.sql, town.store)).toEqual({ done: 0, left: 0 });
      expect((await seen()).status).toBe(200);
      expect(await readdir(town.store.folder)).not.toContain(`${file!.id}.${ending}`);
    }
  });

  test("one address may send so much in an hour, and somebody with an account more", async () => {
    const own = { body: photo, ip: "10.8.0.1" };
    const all = [];
    for (let i = 0; i < 41; i++) all.push((await town.call("POST", "/files/photo", own)).status);
    expect(all.filter((one) => one === 201)).toHaveLength(40);
    expect(all.at(-1)).toBe(429);
    const { session } = await town.join("busy");
    const known = await town.call("POST", "/files/photo", { ...own, as: session });
    expect(known.status).toBe(201);
    let now = 0;
    const limit = new Limit(() => now);
    limit.count("a", 1);
    expect(() => limit.count("a", 1)).toThrow("wait");
    now += 3_600_001;
    expect(() => limit.count("a", 1)).not.toThrow();
  });
});

describe("contributions", () => {
  test("photographs arrive without an account, and only the team sees them", async () => {
    const files = [await give("photo", photo), await give("photo", photo)];
    const { status, body } = await send({ files, words: "Two\r\nlines ‮hidden" });
    expect(status).toBe(201);
    const { id } = body as unknown as { id: string };
    expect((await send({ files: [files[0]] })).body.error).toBe("missing");

    const auditor = await town.join("sees.all", "auditor");
    const all = await town.call("GET", "/contributions", { as: auditor.session });
    const one = (all.body.contributions as unknown as ForTeam[]).find((each) => each.id === id)!;
    expect(one).toMatchObject({
      landmark: "town-hall",
      words: "Two\nlines hidden",
      person: null,
      status: "received",
      files: [{ kind: "photo", about: { size: [60, 40] } }, { kind: "photo" }],
    });
    const url = `/files/${one.files[0]!.id}`;
    const seen = await town.call("GET", url, { as: auditor.session });
    expect(seen.headers).toMatchObject({
      "content-type": "image/webp",
      "x-content-type-options": "nosniff",
      "content-security-policy": "default-src 'none'; sandbox",
      "cache-control": "no-store",
    });
    expect(await sharp(seen.bytes).metadata()).toMatchObject({ width: 60, format: "webp" });
    expect(seen.bytes.includes("Somebody Secret")).toBe(false);
    const other = await town.join("curious.guest");
    expect((await town.call("GET", url, { as: other.session })).status).toBe(404);
    expect((await town.call("GET", url)).status).toBe(401);
    expect((await town.call("GET", `${url}/small`, { as: other.session })).status).toBe(404);
    expect((await town.call("GET", `${url}/small`)).status).toBe(401);
  });

  test("a wrong form is refused", async () => {
    const secret = await give("model", block());
    for (const more of [
      { files: [] },
      { files: [secret], agreed: false },
      { files: [secret], landmark: null },
      { files: [secret], landmark: "../../etc" },
      { files: [secret], landmark: null, at: [9e9, 0] },
      { files: [secret, secret], kind: "model" },
      { files: [secret], person: "somebody" },
    ])
      expect((await send(more)).status, JSON.stringify(more)).toBe(400);
    // A model is no photograph, and a robot learns nothing.
    expect((await send({ files: [secret] })).status).toBe(404);
    expect((await send({ files: [secret], website: "https://spam.example" })).status).toBe(201);
    const right = { kind: "model", landmark: null, at: [12.5, -40], files: [secret] };
    expect((await send(right)).status).toBe(201);
  });

  test("several buildings that stand together arrive as one", async () => {
    const buildings = [
      { landmark: null, at: [10, 20] },
      { landmark: "old-souk", at: [22.5, 20] },
    ];
    const { session } = await town.join("has.a.row");
    const right = { landmark: null, at: [16, 20], buildings };
    const wrong = [
      { ...right, buildings: buildings.slice(1) },
      { ...right, landmark: "town-hall" },
      { ...right, at: null },
      { ...right, buildings: [buildings[0], buildings[0]] },
      { ...right, buildings: [...buildings, { landmark: null, at: [900, 20] }] },
      {
        ...right,
        buildings: Array.from({ length: 7 }, (_, i) => ({ landmark: null, at: [i, 20] })),
      },
    ];
    const files = [await give("photo", photo)];
    for (const more of wrong)
      expect((await send({ files, ...more }, session)).status, JSON.stringify(more)).toBe(400);
    expect((await send({ files, ...right }, session)).status).toBe(201);
    // A page that was opened before this existed sends no list.
    expect((await send({ files: [await give("photo", photo)] }, session)).status).toBe(201);
    const { body } = await town.call("GET", "/contributions/mine", { as: session });
    expect(body.contributions).toMatchObject([{ buildings: [] }, right]);
  });

  test("it goes from the sender through the auditor and the developer to the end", async () => {
    const people = {
      sender: await town.join("sender"),
      auditor: await town.join("decides", "auditor"),
      developer: await town.join("builds", "developer"),
      admin: await town.join("removes", "admin"),
    };
    const as = (who: keyof typeof people) => ({ as: people[who].session });
    const files = [await give("model", block(), people.sender.session)];
    const sent = await send({ kind: "model", files, at: [1, 2] }, people.sender.session);
    const { id } = sent.body as unknown as { id: string };
    const change = (who: keyof typeof people, body: object) =>
      town.call("PATCH", `/contributions/${id}`, { ...as(who), body: { note: "", ...body } });

    expect((await change("sender", { from: "received", to: "rejected" })).status).toBe(403);
    const accept = { from: "received", to: "accepted", sort: "town", note: "Thank you" };
    expect((await change("developer", accept)).status).toBe(403);
    expect((await change("auditor", { ...accept, sort: undefined })).status).toBe(400);
    expect((await change("auditor", accept)).body.contribution).toMatchObject({ sort: "town" });
    // Somebody whose page still shows the old state.
    expect((await change("admin", { from: "received", to: "rejected" })).body.error).toBe(
      "changed",
    );
    const build = { from: "accepted", to: "built", note: "It stands." };
    expect((await change("auditor", build)).status).toBe(403);
    expect((await change("developer", build)).status).toBe(200);

    const mine = await town.call("GET", "/contributions/mine", as("sender"));
    expect(mine.body.contributions).toMatchObject([
      { id, status: "built", sort: "town", note: "It stands.", at: [1, 2] },
    ]);
    const file = (mine.body.contributions as unknown as ForTeam[])[0]!.files[0]!;
    expect(file.about).toMatchObject({ model: { triangles: 12, size: [10, 6, 8] } });
    const own = await town.call("GET", `/files/${file.id}`, as("sender"));
    expect(own.headers["content-disposition"]).toContain("attachment");
    expect(own.bytes.equals(block())).toBe(true);

    const clear = `/contributions/${id}/files` as const;
    expect((await town.call("DELETE", clear, as("auditor"))).status).toBe(403);
    const before = await onDisk();
    expect((await town.call("DELETE", clear, as("admin"))).status).toBe(204);
    expect(await onDisk()).toBe(before - 1);
    expect((await town.call("GET", `/files/${file.id}`, as("admin"))).status).toBe(404);
    const after = await town.call("GET", "/contributions?status=built", as("admin"));
    expect(after.body.contributions).toMatchObject([{ id, files: [], person: "sender" }]);
    const told = (await town.call("GET", "/overview", as("admin"))).body.happened;
    expect((told as unknown as { what: string }[]).map(({ what }) => what).slice(0, 3)).toEqual([
      "contribution-cleared",
      "contribution-built",
      "contribution-accepted",
    ]);
  });

  test("only the team reaches the list", async () => {
    for (const role of ROLES) {
      const { session } = await town.join(`team.${role}`, role);
      const { status } = await town.call("GET", "/contributions", { as: session });
      expect(status, role).toBe(role === "contributor" ? 403 : 200);
    }
    expect((await town.call("GET", "/contributions")).status).toBe(401);
    expect((await town.call("GET", "/contributions/mine")).status).toBe(401);
  });
});
