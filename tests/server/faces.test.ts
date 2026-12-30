import sharp from "sharp";
import { afterAll, beforeAll, expect, test } from "vitest";
import type { PublicNumbers } from "../../ui/src/data/public.ts";
import { FACE } from "../../ui/src/data/account.ts";
import { start, type Town } from "./support.ts";

let town: Town;
beforeAll(async () => {
  town = await start();
});
afterAll(() => town.end());

const photo = (width = 300, height = 200) =>
  sharp({ create: { width, height, channels: 3, background: "#c87828" } })
    .jpeg()
    .withExif({ IFD0: { Artist: "Somebody Secret" } })
    .toBuffer();
const give = async (as: string, body?: Buffer) =>
  town.call("POST", "/me/face", { as, body: body ?? (await photo()) });
const look = async (id: string, as?: string) =>
  (await town.call("GET", `/faces/${id}`, { ...(as && { as }) })).status;

test("a picture becomes a small square, and the old one goes", async () => {
  const { session } = await town.join("has.face");
  const { status, body } = await give(session);
  expect(status).toBe(200);
  const first = body.me!.face!;
  const shown = await town.call("GET", `/faces/${first}`, { as: session });
  expect(shown.headers).toMatchObject({
    "content-type": "image/webp",
    "x-content-type-options": "nosniff",
    "cache-control": "private, max-age=3600",
  });
  const { width, height, exif } = await sharp(shown.bytes).metadata();
  expect({ width, height, exif }).toEqual({ width: FACE.points, height: FACE.points });

  const second = (await give(session)).body.me!.face!;
  expect(second).not.toBe(first);
  expect(await look(first, session)).toBe(404);
  // A new name leaves it alone.
  const named = await town.call("PATCH", "/me", { as: session, body: { name: "Other" } });
  expect(named.body.me!.face).toBe(second);
  const none = await town.call("DELETE", "/me/face", { as: session });
  expect(none.body.me!.face).toBeNull();
  expect(await look(second, session)).toBe(404);
  expect(await town.sql`select id from faces`).toHaveLength(0);
});

test("only pictures are taken, only from somebody with an account, and not without end", async () => {
  const { session } = await town.join("tries.much");
  expect((await town.call("POST", "/me/face", { body: await photo() })).status).toBe(401);
  expect((await give(session, Buffer.from("<svg onload=alert(1)>"))).body.error).toBe("file");
  expect((await give(session, Buffer.alloc(FACE.bytes + 1))).body.error).toBe("large");
  const foreign = { as: session, body: await photo(), from: "https://evil.example" };
  expect((await town.call("POST", "/me/face", foreign)).body.error).toBe("foreign");
  const all = [];
  for (let i = 0; i < 20; i++) all.push((await give(session)).status);
  expect(all).toContain(200);
  expect(all.at(-1)).toBe(429);
});

test("others see it only when the person is named on the home page", async () => {
  const { session } = await town.join("shy.developer", "developer");
  const other = await town.join("looks.on", "auditor");
  const admin = await town.join("sees.all", "admin");
  const id = (await give(session)).body.me!.face!;
  expect(await look(id)).toBe(404);
  expect(await look(id, other.session)).toBe(404);
  expect(await look(id, session)).toBe(200);
  expect(await look(id, admin.session)).toBe(200);

  await town.call("PATCH", "/me", { as: session, body: { public: true } });
  town.forget();
  const { people } = (await town.call("GET", "/public")).body as unknown as PublicNumbers;
  expect(people).toEqual([{ name: "shy.developer", role: "developer", accepted: 0, face: id }]);
  expect(await look(id)).toBe(200);

  // Whoever has given nothing yet is not named, and so not seen.
  const idle = await town.join("open.idler");
  await town.call("PATCH", "/me", { as: idle.session, body: { public: true } });
  expect(await look((await give(idle.session)).body.me!.face!)).toBe(404);

  await town.call("POST", "/me/archive", { as: session });
  expect(await look(id)).toBe(404);
});

test("an administrator takes a picture away, but not from a super administrator", async () => {
  const admin = await town.join("tidy", "admin");
  const person = await town.join("bad.picture");
  const chief = await town.join("chief", "super-admin");
  const id = (await give(person.session)).body.me!.face!;
  await give(chief.session);
  const take = (who: string) => town.call("DELETE", `/people/${who}/face`, { as: admin.session });
  expect((await take(chief.id)).status).toBe(403);
  expect((await take(person.id)).body.person).toMatchObject({ face: null });
  expect(await look(id, person.session)).toBe(404);
  expect((await take(person.id)).status).toBe(404);
  const [event] = await town.sql`select who, what from events where person = ${person.id}
    order by id desc limit 1`;
  expect(event).toEqual({ who: admin.id, what: "face-removed" });
});
