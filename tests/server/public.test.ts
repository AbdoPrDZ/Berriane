import { afterAll, beforeAll, expect, test } from "vitest";
import type { Message, PublicNumbers } from "../../ui/src/data/public.ts";
import { block } from "../support/glb.ts";
import { start, type Town } from "./support.ts";

let town: Town;
beforeAll(async () => {
  town = await start();
});
afterAll(() => town.end());

/** Without what the server remembers for a minute. */
const numbers = async () => {
  town.forget();
  return (await town.call("GET", "/public")).body as unknown as PublicNumbers;
};

test("the numbers count, and only those are named who want to be", async () => {
  expect(await numbers()).toEqual({
    visits: 0,
    contributors: 0,
    auditors: 0,
    developers: 0,
    received: 0,
    built: 0,
    people: [],
    server: expect.objectContaining({
      paidUntil: null,
      daysLeft: null,
      takesFiles: true,
    }) as unknown,
  });
  const auditor = await town.join("shy.auditor", "auditor");
  const developer = await town.join("open.developer", "developer");
  const giver = await town.join("open.giver");
  const idle = await town.join("open.idler");
  for (const { session } of [developer, giver, idle]) {
    const changed = await town.call("PATCH", "/me", { as: session, body: { public: true } });
    expect(changed.body.me).toMatchObject({ public: true });
  }
  // A new name does not change what somebody said about being seen.
  await town.call("PATCH", "/me", { as: giver.session, body: { name: "Aïcha" } });

  const send = async () => {
    const as = giver.session;
    const file = await town.call("POST", "/files/model", { as, body: block() });
    const { secret } = file.body as unknown as { secret: string };
    const body = {
      kind: "model",
      landmark: "town-hall",
      at: null,
      words: "",
      taken: "",
      credit: "",
      files: [secret],
      agreed: true,
      website: "",
    };
    const made = await town.call("POST", "/contributions", { as, body });
    return (made.body as unknown as { id: string }).id;
  };
  const decide = (id: string, to: string) =>
    town.call("PATCH", `/contributions/${id}`, {
      as: auditor.session,
      body: { from: "received", to, note: "", ...(to === "accepted" && { sort: "town" }) },
    });
  await decide(await send(), "rejected");
  expect((await numbers()).contributors).toBe(0);
  const id = await send();
  expect((await numbers()).people.map(({ name }) => name)).toEqual(["open.developer"]);
  await decide(id, "accepted");
  await town.call("POST", "/visit");
  await town.call("POST", "/visit");
  const found = await numbers();
  expect(found).toMatchObject({
    visits: 2,
    contributors: 1,
    auditors: 1,
    developers: 1,
    received: 1,
    built: 0,
  });
  expect(found.people).toEqual([
    { name: "Aïcha", role: "contributor", accepted: 1, face: null },
    { name: "open.developer", role: "developer", accepted: 0, face: null },
  ]);

  await town.call("PATCH", "/me", { as: giver.session, body: { public: false } });
  await town.call("POST", "/me/archive", { as: developer.session });
  expect((await numbers()).people).toEqual([]);
});

test("one address cannot count itself again and again", async () => {
  const before = (await numbers()).visits;
  for (let i = 0; i < 40; i++) {
    const { status } = await town.call("POST", "/visit", { ip: "10.7.0.1" });
    expect(status).toBe(204);
  }
  expect((await numbers()).visits).toBe(before + 30);
});

test("messages reach the administrators and nobody else", async () => {
  const body = { words: "The arch is\nwrong", reach: "0555 00 00 00", website: "" };
  expect((await town.call("POST", "/messages", { body, ip: "10.7.0.2" })).status).toBe(201);
  for (const wrong of [{ ...body, words: "  " }, { ...body, more: 1 }, {}])
    expect((await town.call("POST", "/messages", { body: wrong, ip: "10.7.0.3" })).status).toBe(
      400,
    );
  const robot = { ...body, website: "https://spam.example" };
  expect((await town.call("POST", "/messages", { body: robot, ip: "10.7.0.4" })).status).toBe(201);
  const many = [];
  for (let i = 0; i < 6; i++)
    many.push((await town.call("POST", "/messages", { body, ip: "10.7.0.5" })).status);
  expect(many).toEqual([201, 201, 201, 201, 201, 429]);

  const admin = await town.join("reader", "admin");
  for (const role of ["contributor", "auditor", "developer"] as const) {
    const { session } = await town.join(`nosy.${role}`, role);
    expect((await town.call("GET", "/messages", { as: session })).status).toBe(403);
  }
  const read = async (done: string) =>
    (await town.call("GET", `/messages?done=${done}`, { as: admin.session })).body as unknown as {
      messages: Message[];
      total: number;
    };
  const open = await read("no");
  expect(open.total).toBe(6);
  expect(open.messages.at(-1)).toMatchObject({ words: "The arch is\nwrong", person: null });
  const url = `/messages/${open.messages[0]!.id}`;
  const mark = { as: admin.session, body: { done: true } };
  expect((await town.call("PATCH", url, mark)).status).toBe(204);
  expect([(await read("no")).total, (await read("yes")).total]).toEqual([5, 1]);
});
