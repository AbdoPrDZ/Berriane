// What happens when the disk gets full, and until when the server is paid.

import { readdir } from "node:fs/promises";
import { afterAll, beforeAll, expect, test, vi } from "vitest";
import type { PublicNumbers } from "../../ui/src/data/public.ts";
import { block } from "../support/glb.ts";
import { start, type Town } from "./support.ts";

const GB = 1024 ** 3;
/** A disk of 1000 GB, of which the system keeps 50 for itself. */
const disk = vi.hoisted(() => ({ used: 0 }));
vi.mock("node:fs/promises", async (real) => ({
  ...(await real<typeof import("node:fs/promises")>()),
  statfs: () =>
    Promise.resolve({
      bsize: 1024 ** 2,
      blocks: 1000 * 1024,
      bfree: (1000 - disk.used) * 1024,
      bavail: Math.max(0, 950 - disk.used) * 1024,
    }),
}));

let town: Town;
beforeAll(async () => {
  town = await start();
});
afterAll(() => town.end());

const server = async () => {
  town.forget();
  return ((await town.call("GET", "/public")).body as unknown as PublicNumbers).server;
};
const give = () => town.call("POST", "/files/model", { body: block() });

test("from 98 of 100 on no file is taken", async () => {
  disk.used = 930; // 97.89 of 100
  expect(await server()).toMatchObject({
    total: 1000 * GB,
    used: 930 * GB,
    percent: 97,
    takesFiles: true,
  });
  expect((await give()).status).toBe(201);
  disk.used = 931; // exactly 98
  expect(await server()).toMatchObject({ percent: 98, takesFiles: false });
  const before = await readdir(town.store.folder);
  expect(await give()).toMatchObject({ status: 507, body: { error: "full" } });
  expect(await readdir(town.store.folder)).toEqual(before);
  // The rest goes on.
  const body = { words: "Can I help?", reach: "", website: "" };
  expect((await town.call("POST", "/messages", { body })).status).toBe(201);
  disk.used = 500;
  expect((await give()).status).toBe(201);
});

test("only a super administrator says until when the server is paid", async () => {
  const pay = (paidUntil: unknown, as?: string) =>
    town.call("PATCH", "/server", { body: { paidUntil }, ...(as && { as }) });
  expect((await pay("2999-01-31")).status).toBe(401);
  for (const role of ["contributor", "auditor", "developer", "admin"] as const) {
    const { session } = await town.join(`payer.${role}`, role);
    expect((await pay("2999-01-31", session)).status).toBe(403);
  }
  const chief = await town.join("payer.chief", "super-admin");
  for (const wrong of ["2999-02-30", "soon", "", 5, undefined])
    expect((await pay(wrong, chief.session)).status).toBe(400);
  expect(await server()).toMatchObject({ paidUntil: null, daysLeft: null });

  expect((await pay("2999-01-31", chief.session)).status).toBe(204);
  // Without `forget`: everybody sees it at once.
  const seen = (await town.call("GET", "/public")).body as unknown as PublicNumbers;
  expect(seen.server.paidUntil).toBe("2999-01-31");
  expect(seen.server.daysLeft).toBeGreaterThan(300_000);
  const [event] = await town.sql`select what, who from events order by id desc limit 1`;
  expect(event).toMatchObject({ what: "server-paid", who: chief.id });

  await town.sql`update server set paid_until = current_date`;
  expect((await server()).daysLeft).toBe(0);
  await town.sql`update server set paid_until = current_date - 1`;
  expect((await server()).daysLeft).toBe(-1);
  expect((await pay(null, chief.session)).status).toBe(204);
  expect(await server()).toMatchObject({ paidUntil: null, daysLeft: null });
});
