import { readdir } from "node:fs/promises";
import { gunzipSync } from "node:zlib";
import { afterAll, beforeAll, beforeEach, expect, test } from "vitest";
import { readGiven } from "../../ui/src/core/given.ts";
import { ROLES, type Me } from "../../ui/src/data/account.ts";
import type { ForTeam } from "../../ui/src/data/contribution.ts";
import type { PublishedList, PublishedModel } from "../../ui/src/data/published.ts";
import { block, roughWall } from "../support/glb.ts";
import { start, type Town } from "./support.ts";

type Person = Me & { session: string };
let town: Town;
let auditor: Person;
let sender: Person;
beforeAll(async () => {
  town = await start();
  auditor = await town.join("auditor", "auditor");
  sender = await town.join("sender");
});
afterAll(() => town.end());
beforeEach(() => town.sql`delete from published`);

let number = 0;
const send = async (more: object = {}, model: Uint8Array = block()) => {
  number++;
  const ip = `10.8.0.${number}`;
  const { body: file } = await town.call("POST", "/files/model", { body: model, ip });
  const { secret } = file as unknown as { secret: string };
  const { status, body } = await town.call("POST", "/contributions", {
    as: sender.session,
    ip,
    body: {
      kind: "model",
      landmark: null,
      at: [number * 10, 5],
      buildings: [],
      words: "",
      taken: "",
      credit: "Yamina",
      agreed: true,
      website: "",
      files: [secret],
      ...more,
    },
  });
  expect(status).toBe(201);
  return (body as unknown as { id: string }).id;
};
const publish = (id: string, as = auditor.session, from = "received") =>
  town.call("POST", `/contributions/${id}/publish`, { as, body: { from } });
const unpublish = (id: string, as = auditor.session) =>
  town.call("DELETE", `/contributions/${id}/publish`, { as });
const models = async () =>
  ((await town.call("GET", "/models")).body as unknown as PublishedList).models;
const one = (body: unknown) => (body as { contribution: ForTeam }).contribution;

test("an auditor sees a model, publishes it for everybody, and takes it out again", async () => {
  const id = await send({ at: [12.3, -4.5] });
  const seen = await town.call("GET", `/contributions/${id}/preview`, { as: auditor.session });
  expect(seen.body).toMatchObject({ status: "received", model: { at: [12.3, -4.5], high: 6 } });
  // Looking at it publishes nothing.
  expect(await models()).toEqual([]);

  const { status, body } = await publish(id);
  expect(status).toBe(200);
  expect(one(body)).toMatchObject({ status: "built", sort: "town", published: true });
  const [model, ...more] = await models();
  expect(more).toEqual([]);
  expect(model).toEqual({
    id: expect.any(String) as string,
    at: [12.3, -4.5],
    buildings: [[12.3, -4.5]],
    credit: "Yamina",
    triangles: { fine: 12, middle: 12, far: 12 },
    high: 6,
  } satisfies PublishedModel);
  // Neither the contribution nor the file is named.
  expect(model!.id).not.toBe(id);
  const shape = await town.call("GET", `/models/${model!.id}/far`);
  const [given] = readGiven(gunzipSync(shape.bytes));
  expect(given).toMatchObject({ at: [12.3, -4.5], surfaces: [{ layer: "render" }] });

  expect(one((await unpublish(id)).body)).toMatchObject({ status: "accepted", published: false });
  expect(await models()).toEqual([]);
  expect((await town.call("GET", `/models/${model!.id}/far`)).status).toBe(404);
  expect((await unpublish(id)).body.error).toBe("changed");
  // And in again, under another name.
  await publish(id, auditor.session, "accepted");
  expect((await models())[0]!.id).not.toBe(model!.id);
});

test("only auditors and administrators may look at it in the town, publish, and take out", async () => {
  const id = await send();
  const inside = await send();
  await publish(inside);
  for (const role of [undefined, ...ROLES]) {
    const may = role === "auditor" || role === "admin" || role === "super-admin";
    const as = role && (await town.join(`tries-${role}`, role)).session;
    const refused = as ? 403 : 401;
    const ask = (method: "GET" | "POST" | "DELETE", url: string, body?: object) =>
      town.call(method, `/contributions/${url}`, { ...(as && { as }), ...(body && { body }) });
    expect((await ask("GET", `${id}/preview`)).status, role).toBe(may ? 200 : refused);
    expect((await ask("GET", `${id}/preview/fine`)).status, role).toBe(may ? 200 : refused);
    expect((await ask("POST", `${id}/publish`, { from: "received" })).status, role).toBe(
      may ? 200 : refused,
    );
    if (may) await unpublish(id);
    if (may) await town.sql`update contributions set status = 'received' where id = ${id}`;
    expect((await ask("DELETE", `${inside}/publish`)).status, role).toBe(may ? 200 : refused);
    if (may) await publish(inside, auditor.session, "accepted");
  }
  const foreign = await town.call("POST", `/contributions/${id}/publish`, {
    as: auditor.session,
    body: { from: "received" },
    from: "https://elsewhere.example",
  });
  expect(foreign.body.error).toBe("foreign");
});

test("a landmark is never published, also not in a group", async () => {
  const landmark = await send({ landmark: "town-hall" });
  const group = await send({
    at: [500, 500],
    buildings: [
      { landmark: null, at: [495, 500] },
      { landmark: "town-hall", at: [505, 500] },
    ],
  });
  for (const id of [landmark, group]) {
    const url = `/contributions/${id}/preview`;
    expect((await town.call("GET", url, { as: auditor.session })).body.error).toBe("landmark");
    expect((await publish(id)).body.error).toBe("landmark");
  }
  expect(await models()).toEqual([]);
});

test("one building has one model at most, also when two people press at once", async () => {
  const [a, b] = [await send({ at: [700, 0] }), await send({ at: [700, 0] })];
  const group = await send({
    at: [705, 0],
    buildings: [
      { landmark: null, at: [700, 0] },
      { landmark: null, at: [710, 0] },
    ],
  });
  const both = await Promise.all([publish(a), publish(b)]);
  expect(both.map(({ status }) => status).sort()).toEqual([200, 409]);
  expect(both.find(({ status }) => status === 409)!.body.error).toBe("occupied");
  expect((await publish(group)).body.error).toBe("occupied");
  await unpublish(both[0].status === 200 ? a : b);
  expect((await publish(group)).status).toBe(200);
  expect((await models())[0]!.buildings).toEqual([
    [700, 0],
    [710, 0],
  ]);
});

test("the file that was sent stays private", async () => {
  const id = await send();
  await publish(id);
  const [file] = await town.sql<{ id: string }[]>`select id from files where contribution = ${id}`;
  const other = await town.join("other");
  expect((await town.call("GET", `/files/${file!.id}`)).status).toBe(401);
  expect((await town.call("GET", `/files/${file!.id}`, { as: other.session })).status).toBe(404);
  for (const name of [file!.id, id])
    expect((await town.call("GET", `/models/${name}/fine`)).status).toBe(404);
  const said = JSON.stringify(await models());
  for (const secret of [file!.id, id, sender.id, "sender"]) expect(said).not.toContain(secret);
  for (const form of ["whole", "fine, who", "id"])
    expect((await town.call("GET", `/models/${id}/${encodeURIComponent(form)}`)).status).toBe(400);
});

test("while it is published nobody changes it beside that, and removing its files takes it out", async () => {
  const id = await send();
  await publish(id);
  const developer = await town.join("developer", "developer");
  const admin = await town.join("admin", "admin");
  for (const as of [developer.session, admin.session]) {
    const body = { from: "built", to: "accepted", sort: "town", note: "" };
    expect((await town.call("PATCH", `/contributions/${id}`, { as, body })).body.error).toBe(
      "forbidden",
    );
  }
  await town.call("DELETE", `/contributions/${id}/files`, { as: admin.session });
  expect(await models()).toEqual([]);
  const [row] = await town.sql`select status from contributions where id = ${id}`;
  expect(row!.status).toBe("accepted");
  expect((await publish(id, auditor.session, "accepted")).body.error).toBe("missing");
  const left = await readdir(town.store.folder);
  expect(left.length).toBeGreaterThan(0);
});

test("what is too heavy stays out, and what is rich gets simpler forms", async () => {
  const heavy = await send({}, roughWall(101));
  expect((await publish(heavy)).body.error).toBe("heavy");
  const rich = await send({}, roughWall(60));
  expect((await publish(rich)).status).toBe(200);
  const [{ triangles }] = (await models()) as [PublishedModel];
  expect(triangles.fine).toBe(7200);
  expect(triangles.middle).toBeLessThanOrEqual(2000);
  expect(triangles.far).toBeLessThanOrEqual(400);
  expect(triangles.far).toBeGreaterThan(20);
});

test("a file whose numbers are not there is refused, and photographs cannot be published", async () => {
  const broken = block();
  // The list of corners begins behind the end of the file.
  const id = await send(
    {},
    block([10, 6, 8], (gltf) => {
      (gltf.bufferViews as { byteOffset: number }[])[0]!.byteOffset = broken.length;
    }),
  );
  expect((await publish(id)).body.error).toBe("file");
  await town.sql`update contributions set kind = 'photos' where id = ${id}`;
  expect((await publish(id)).body.error).toBe("missing");
});
