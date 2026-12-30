import { generateKeyPair } from "jose";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { isAdmin, ROLES } from "../../ui/src/data/account.ts";
import { clean, createLink, ensureSuperAdmin } from "../../server/accounts.ts";
import { buildApp } from "../../server/app.ts";
import { connect, migrate } from "../../server/database.ts";
import { googleReader } from "../../server/google.ts";
import { isWeak } from "../../server/secrets.ts";
import { readSettings } from "../../server/settings.ts";
import { Throttle } from "../../server/throttle.ts";
import {
  emptyDatabase,
  keys,
  PASSWORD,
  PROJECT,
  proof,
  SITE,
  start,
  type Town,
} from "./support.ts";

let town: Town;
beforeAll(async () => {
  town = await start();
});
afterAll(() => town.end());

const invite = async (role: (typeof ROLES)[number] = "contributor") =>
  (await createLink(town.sql, null, { kind: "invitation", name: "Guest", role })).secret;
const using = (secret: string, username: string, password = PASSWORD) => ({
  body: { kind: "invitation", secret, name: "Guest", username, password },
});
const signIn = (username: string, password = PASSWORD, ip = "10.0.0.2") =>
  town.call("POST", "/session/local", { body: { username, password }, ip });

describe("server and database", () => {
  test("the tables are made once, also when two servers start together", async () => {
    const { sql, end } = await emptyDatabase();
    const made = await Promise.all([migrate(sql), migrate(sql)]);
    expect(made.flat()).toEqual([
      "001-accounts.sql",
      "002-super-admin.sql",
      "003-contributions.sql",
      "004-public.sql",
      "005-packed-files.sql",
      "006-server.sql",
      "007-buildings.sql",
      "008-faces.sql",
      "009-published.sql",
    ]);
    expect(await migrate(sql)).toEqual([]);
    await end();
  });

  test("health tells the truth", async () => {
    expect(await town.call("GET", "/health")).toMatchObject({ status: 200, body: { ok: true } });
    const sql = connect({
      DB_HOST: "127.0.0.1",
      DB_PORT: 1,
      DB_NAME: "none",
      DB_USER: "nobody",
      DB_PASSWORD: "x",
    });
    const app = buildApp({
      sql,
      store: { folder: "none", limitGB: 1 },
      readGoogle: googleReader(""),
      settings: { SITE, PROXIES: "", FIREBASE_PROJECT: "", FIREBASE_KEY: "" },
    });
    expect((await app.inject("/api/health")).statusCode).toBe(503);
    await app.close();
    await sql.end();
  });

  test("only our page may change something", async () => {
    const secret = await invite();
    for (const from of ["https://elsewhere.example", "null", ""])
      expect(
        (await town.call("POST", "/links/use", { ...using(secret, "stranger"), from })).body.error,
      ).toBe("foreign");
  });

  test("a wrong form is refused, and what was typed is not repeated", async () => {
    const secret = await invite();
    const answer = await town.call("POST", "/links/use", using(secret, "a b", "short"));
    expect(answer).toMatchObject({ status: 400, body: { error: "invalid" } });
    expect(answer.body.fields).toEqual(["username", "password"]);
    expect(JSON.stringify(answer.body)).not.toContain("short");
    const large = { body: { username: "x".repeat(40_000), password: "y" } };
    expect((await town.call("POST", "/session/local", large)).status).toBe(413);
    expect((await town.call("GET", "/nothing")).body.error).toBe("missing");
  });

  test("wrong settings are named without their values", () => {
    const wrong = {
      DB_NAME: "x",
      DB_USER: "me",
      DB_PASSWORD: "hidden",
      DB_PORT: "hidden",
      SITE: "no",
    };
    expect(() => readSettings(wrong)).toThrow("DB_PORT, SITE");
    expect(() => readSettings(wrong)).not.toThrow("hidden");
  });
});

describe("links and local accounts", () => {
  test("a link makes one account with the role of the invitation", async () => {
    const secret = await invite("auditor");
    const seen = await town.call("POST", "/links/check", { body: { secret } });
    expect(seen.body).toEqual({ kind: "invitation", name: "Guest", role: "auditor" });
    const first = await town.call("POST", "/links/use", using(secret, "Aïcha".replace("ï", "i")));
    expect(first.body.me).toMatchObject({ role: "auditor", kind: "local", known: "aicha" });
    expect(first.cookie).toMatch(/HttpOnly; SameSite=Lax$/);
    expect((await town.call("GET", "/me", { as: first.session! })).body.me?.known).toBe("aicha");
    expect((await town.call("POST", "/links/use", using(secret, "second"))).body.error).toBe(
      "link",
    );
    expect((await town.call("POST", "/links/check", { body: { secret } })).status).toBe(410);
  });

  test("used many times at the same moment, it still makes one", async () => {
    const secret = await invite();
    const all = await Promise.all(
      [1, 2, 3, 4].map((i) => town.call("POST", "/links/use", using(secret, `same.moment${i}`))),
    );
    expect(all.map((one) => one.status).sort()).toEqual([200, 410, 410, 410]);
    const made = await town.sql`select id from people where username like 'same.moment%'`;
    expect(made).toHaveLength(1);
  });

  test("a taken user name or a weak password leaves the link open", async () => {
    await town.join("brahim");
    const secret = await invite();
    expect((await town.call("POST", "/links/use", using(secret, "BRAHIM"))).body.error).toBe(
      "taken",
    );
    const weak = using(secret, "slimane", "slimane123456");
    expect((await town.call("POST", "/links/use", weak)).body.error).toBe("weak");
    expect((await town.call("POST", "/links/use", using(secret, "سليمان"))).status).toBe(200);
    expect((await signIn("سليمان")).status).toBe(200);
  });

  test("old and taken back links do nothing", async () => {
    const admin = await town.join("links.admin", "admin");
    const old = await invite();
    await town.sql`update links set expires_at = now() - interval '1 minute' where used_at is null`;
    expect((await town.call("POST", "/links/use", using(old, "too.late"))).body.error).toBe("link");

    const made = await town.call("POST", "/links", {
      as: admin.session,
      body: { kind: "invitation", name: "Guest", role: "developer" },
    });
    expect(made.status).toBe(201);
    const { id, secret } = made.body as unknown as { id: string; secret: string };
    const open = await town.call("GET", "/links", { as: admin.session });
    expect(open.body.links).toMatchObject([{ id, role: "developer", name: "Guest" }]);
    expect(JSON.stringify(open.body)).not.toContain(secret);
    expect((await town.call("DELETE", `/links/${id}`, { as: admin.session })).status).toBe(204);
    expect((await town.call("DELETE", `/links/${id}`, { as: admin.session })).status).toBe(404);
    expect((await town.call("POST", "/links/use", using(secret, "too.late"))).body.error).toBe(
      "link",
    );
  });

  test("a new password ends the old sessions and the old password", async () => {
    const admin = await town.join("reset.admin", "admin");
    const person = await town.join("forgetful");
    const ask = { as: admin.session, body: { kind: "password", person: person.id } };
    const first = (await town.call("POST", "/links", ask)).body as unknown as { secret: string };
    const { secret } = (await town.call("POST", "/links", ask)).body as unknown as typeof first;
    const password = "another fine sentence";
    const use = (one: string) =>
      town.call("POST", "/links/use", { body: { kind: "password", secret: one, password } });
    expect((await use(first.secret)).body.error).toBe("link");
    // It cannot be used to make an account.
    expect((await town.call("POST", "/links/use", using(secret, "sneaky"))).body.error).toBe(
      "link",
    );
    const { session } = await use(secret);
    expect((await town.call("GET", "/me", { as: person.session })).status).toBe(401);
    expect((await town.call("GET", "/me", { as: session! })).status).toBe(200);
    expect((await signIn("forgetful")).status).toBe(401);
    expect((await signIn("forgetful", password)).status).toBe(200);
  });

  test("the page learns who is signed in, and how to reach Google", async () => {
    const { session, id } = await town.join("asking");
    expect((await town.call("GET", "/session")).body).toEqual({ me: null, google: null });
    expect((await town.call("GET", "/session", { as: session })).body.me?.id).toBe(id);
    const other = await start(SITE, "public-key");
    const { body } = await other.call("GET", "/session");
    expect(body.google).toEqual({ project: PROJECT, key: "public-key" });
    await other.end();
  });

  test("signing out and time end a session", async () => {
    const { session } = await town.join("leaving");
    const out = await town.call("DELETE", "/session", { as: session });
    expect(out.cookie).toContain("Max-Age=0");
    expect((await town.call("GET", "/me", { as: session })).status).toBe(401);
    const later = (await signIn("leaving")).session!;
    await town.sql`update sessions set expires_at = now() - interval '1 second'`;
    expect((await town.call("GET", "/me", { as: later })).status).toBe(401);
    await clean(town.sql);
    expect(await town.sql`select 1 from sessions`).toHaveLength(0);
  });

  test("a wrong password and an unknown name get the same answer, and then people wait", async () => {
    await town.join("guarded");
    const answers = async (name: string, ip: string) => {
      const all = [];
      for (let i = 0; i < 6; i++) all.push(await signIn(name, "not the password", ip));
      return all.map(({ status, body }) => ({ status, body }));
    };
    const known = await answers("guarded", "10.1.0.1");
    expect(known).toEqual(await answers("nobody.here", "10.1.0.2"));
    expect(known[4]).toEqual({ status: 401, body: { error: "sign-in" } });
    expect(known[5]).toEqual({ status: 429, body: { error: "wait", seconds: 5 } });
    // Another person at the same place is not held up.
    await town.join("neighbour");
    expect((await signIn("neighbour", PASSWORD, "10.1.0.1")).status).toBe(200);
  });

  test("whoever tries many names waits, and people elsewhere do not", async () => {
    await town.join("elsewhere");
    const tries = [];
    for (let i = 0; i < 21; i++) tries.push((await signIn(`guess.${i}`, "x", "10.3.0.1")).status);
    expect(tries.filter((one) => one === 401)).toHaveLength(20);
    expect(tries.at(-1)).toBe(429);
    expect((await signIn("elsewhere", PASSWORD, "10.3.0.2")).status).toBe(200);
    // What somebody writes into the header themselves is not believed.
    expect((await signIn("elsewhere", PASSWORD, "10.3.0.9, 10.3.0.1")).status).toBe(429);
  });

  test("many tries at the same moment do not slip through", async () => {
    await town.join("rushed");
    const all = await Promise.all(
      Array.from({ length: 12 }, () => signIn("rushed", "wrong", "10.2.0.1")),
    );
    expect(all.filter((one) => one.status === 401)).toHaveLength(5);
  });

  test("the wait grows up to five minutes and is forgotten", () => {
    let now = 0;
    const throttle = new Throttle(2, () => now);
    const waits = () => {
      try {
        throttle.start("a");
        return 0;
      } catch (error) {
        return (error as { answer: { seconds: number } }).answer.seconds;
      }
    };
    expect([waits(), waits(), waits()]).toEqual([0, 0, 5]);
    for (let i = 0; i < 10; i++) {
      now += 300_000;
      expect(waits()).toBe(0);
    }
    expect(waits()).toBe(300);
    throttle.clear("a");
    expect(waits()).toBe(0);
  });

  test("weak passwords are recognised", () => {
    for (const bad of ["password123", "aaaaaaaaaaaa", "1234567890", "Berriane2026!", "azertyuiop"])
      expect(isWeak(bad, "somebody"), bad).toBe(true);
    for (const good of [PASSWORD, "نخلة عند الوادي", "kT7vQpLm2x"])
      expect(isWeak(good, "somebody"), good).toBe(false);
  });

  test("nothing secret is in the database or in the log as it is", async () => {
    const link = await invite();
    const { session } = await town.call("POST", "/links/use", using(link, "secretive"));
    const all = JSON.stringify([
      await town.sql`select * from people`,
      await town.sql`select * from links`,
      await town.sql`select * from sessions`,
      await town.sql`select * from events`,
      town.written,
    ]);
    for (const secret of [link, session!, PASSWORD]) expect(all).not.toContain(secret);
  });
});

describe("Google", () => {
  const enter = async (given: Promise<string> | string) =>
    town.call("POST", "/session/google", { body: { proof: await given } });

  test("anybody gets an account, and the same one the next time", async () => {
    const first = await enter(proof("nouh"));
    expect(first.body.me).toMatchObject({
      name: "nouh",
      role: "contributor",
      kind: "google",
      known: "nouh@example.org",
    });
    await town.call("PATCH", "/me", { as: first.session!, body: { name: "نوح" } });
    // Another Firebase project and another address: still the same person at Google.
    const again = await enter(proof("nouh", { sub: "other", email: "new@example.org" }));
    expect(again.body.me).toEqual({ ...first.body.me, name: "نوح", known: "new@example.org" });
  });

  test("a proof cannot give a role", async () => {
    const { body } = await enter(proof("greedy", { role: "admin", admin: true }));
    expect(body.me?.role).toBe("contributor");
  });

  test("false proofs are refused", async () => {
    const now = Math.floor(Date.now() / 1000);
    const { privateKey } = await generateKeyPair("RS256");
    const good = await proof("false");
    const [head, , sign] = good.split(".");
    const other = (await proof("other")).split(".")[1];
    const none = Buffer.from('{"alg":"none"}').toString("base64url");
    const google = { "google.com": ["google-false"] };
    const all: Record<string, Promise<string> | string> = {
      "another key": proof("false", {}, privateKey),
      "changed after signing": `${head}.${other}.${sign}`,
      "not signed": `${none}.${good.split(".")[1]}.`,
      "no proof at all": "hello",
      "another project": proof("false", { aud: "another" }),
      "another sender": proof("false", { iss: "https://securetoken.google.com/another" }),
      "too old": proof("false", { iat: now - 7200, exp: now - 3600 }),
      "without an end": proof("false", { exp: undefined }),
      "address not verified": proof("false", { email_verified: false }),
      "another way to sign in": proof("false", {
        firebase: { sign_in_provider: "password", identities: google },
      }),
      "without an id": proof("false", {
        firebase: { sign_in_provider: "google.com", identities: {} },
      }),
    };
    for (const [why, one] of Object.entries(all))
      expect(await enter(one), why).toMatchObject({ status: 401, body: { error: "sign-in" } });
    expect(await town.sql`select 1 from people where google_id = 'google-false'`).toHaveLength(0);
  });

  test("it says when Google is off or cannot be reached", async () => {
    const good = await proof("nobody");
    await expect(googleReader("", keys)(good)).rejects.toMatchObject({
      answer: { error: "google" },
    });
    const down = () => Promise.reject(new TypeError("fetch failed"));
    await expect(googleReader(PROJECT, down)(good)).rejects.toMatchObject({
      answer: { error: "google" },
    });
  });
});

describe("people and roles", () => {
  test("only administrators reach their routes", async () => {
    const target = await town.join("target");
    const routes = [
      ["GET", "/overview"],
      ["GET", "/people"],
      ["PATCH", `/people/${target.id}`, { role: "admin" }],
      ["DELETE", `/people/${target.id}/face`],
      ["GET", "/links"],
      ["POST", "/links", { kind: "invitation", name: "Friend", role: "admin" }],
      ["DELETE", `/links/${target.id}`],
    ] as const;
    for (const role of ROLES.filter((one) => !isAdmin(one))) {
      const { session } = await town.join(`curious.${role}`, role);
      for (const [method, url, body] of routes)
        expect(
          (await town.call(method, url, { as: session, ...(body && { body }) })).body.error,
        ).toBe("forbidden");
    }
    for (const [method, url, body] of routes)
      expect((await town.call(method, url, { ...(body && { body }) })).status).toBe(401);
    for (const as of ["false", "x".repeat(43)])
      expect((await town.call("GET", "/me", { as })).status).toBe(401);
  });

  test("an administrator finds people and changes roles", async () => {
    const admin = await town.join("finder", "admin");
    const person = await town.join("hidden.palm");
    const find = async (text: string) =>
      (await town.call("GET", `/people?text=${encodeURIComponent(text)}`, { as: admin.session }))
        .body as unknown as { people: { id: string }[]; total: number };
    expect((await find("HIDDEN")).people).toMatchObject([{ id: person.id, archived: null }]);
    expect((await find("%")).total).toBe(0);
    expect(JSON.stringify(await find(""))).not.toContain("scrypt");
    const url = `/people/${person.id}`;
    const changed = await town.call("PATCH", url, { as: admin.session, body: { role: "auditor" } });
    expect(changed.body.person).toMatchObject({ role: "auditor" });
    expect((await town.call("GET", "/me", { as: person.session })).body.me?.role).toBe("auditor");
    for (const body of [{}, { role: "king" }, { password: "x" }])
      expect((await town.call("PATCH", url, { as: admin.session, body })).status).toBe(400);
    const events =
      await town.sql`select who, what from events where person = ${person.id} order by id`;
    expect(events.at(-1)).toEqual({ who: admin.id, what: "role-auditor" });
  });

  test("the overview counts accounts and links, and tells what happened", async () => {
    const own = await start();
    const admin = await own.join("counter", "admin");
    const gone = await own.join("counted");
    await own.join("another");
    const as = admin.session;
    await own.call("PATCH", `/people/${gone.id}`, { as, body: { archived: true } });
    await own.call("POST", "/links", {
      as,
      body: { kind: "invitation", name: "Guest", role: "auditor" },
    });
    const { body } = await own.call("GET", "/overview", { as });
    expect(body).toMatchObject({
      roles: { contributor: 1, auditor: 0, developer: 0, admin: 1, "super-admin": 0 },
      archived: 1,
      links: 1,
    });
    const happened = body.happened as unknown as { what: string; who: string; person: string }[];
    expect(happened[0]).toMatchObject({ what: "link-invitation", who: "counter", person: null });
    expect(happened[1]).toMatchObject({ what: "archived", who: "counter", person: "counted" });
    expect(happened.at(-1)).toMatchObject({ what: "link-invitation", who: null });
    await own.end();
  });

  test("an archived person is out at once, and the data stays", async () => {
    const admin = await town.join("archivist", "admin");
    const person = await town.join("archived.one");
    const set = (archived: boolean) =>
      town.call("PATCH", `/people/${person.id}`, { as: admin.session, body: { archived } });
    expect((await set(true)).body.person).toMatchObject({ known: "archived.one" });
    expect((await town.call("GET", "/me", { as: person.session })).status).toBe(401);
    expect((await signIn("archived.one")).body.error).toBe("archived");
    // Whoever does not know the password does not learn that it is archived.
    expect((await signIn("archived.one", "not the password")).body.error).toBe("sign-in");
    const link = { as: admin.session, body: { kind: "password", person: person.id } };
    expect((await town.call("POST", "/links", link)).status).toBe(404);
    expect((await set(false)).status).toBe(200);
    expect((await signIn("archived.one")).status).toBe(200);
  });

  test("somebody who archives themselves cannot come back alone", async () => {
    const { session } = await town.call("POST", "/session/google", {
      body: { proof: await proof("gone") },
    });
    expect((await town.call("POST", "/me/archive", { as: session! })).status).toBe(204);
    const back = await town.call("POST", "/session/google", {
      body: { proof: await proof("gone") },
    });
    expect(back).toMatchObject({ status: 403, body: { error: "archived" } });
    expect(await town.sql`select 1 from people where google_id = 'google-gone'`).toHaveLength(1);
  });

  test("the last super administrator stays, also when two act at the same moment", async () => {
    const alone = await start();
    const [a, b] = [
      await alone.join("first", "super-admin"),
      await alone.join("second", "super-admin"),
    ];
    const body = { role: "admin" };
    const both = await Promise.all([
      alone.call("PATCH", `/people/${b.id}`, { as: a.session, body }),
      alone.call("PATCH", `/people/${a.id}`, { as: b.session, body }),
    ]);
    expect(both.map((one) => one.status).sort()).toEqual([200, 403]);
    // An administrator does not count.
    const [left, ...more] = await alone.sql<
      { id: string }[]
    >`select id from people where role = 'super-admin'`;
    expect(more).toEqual([]);
    const as = left!.id === a.id ? a.session : b.session;
    expect((await alone.call("POST", "/me/archive", { as })).body.error).toBe("last-super-admin");
    expect((await alone.call("PATCH", `/people/${left!.id}`, { as, body })).body.error).toBe(
      "last-super-admin",
    );
    await alone.end();
  });

  test("an administrator cannot reach super administrators, or become one", async () => {
    const [top, admin] = [await town.join("top", "super-admin"), await town.join("mid", "admin")];
    const person = await town.join("ordinary");
    const as = admin.session;
    const refused = [
      ["PATCH", `/people/${top.id}`, { role: "contributor" }],
      ["PATCH", `/people/${top.id}`, { archived: true }],
      ["PATCH", `/people/${admin.id}`, { role: "super-admin" }],
      ["PATCH", `/people/${person.id}`, { role: "super-admin" }],
      ["POST", "/links", { kind: "password", person: top.id }],
      ["POST", "/links", { kind: "invitation", name: "Friend", role: "super-admin" }],
    ] as const;
    for (const [method, url, body] of refused)
      expect((await town.call(method, url, { as, body })).body.error).toBe("forbidden");
    // A link for the password from before must not open the account of a super administrator.
    const made = await town.call("POST", "/links", {
      as,
      body: { kind: "password", person: person.id },
    });
    const { secret } = made.body as unknown as { secret: string };
    const url = `/people/${person.id}`;
    const up = await town.call("PATCH", url, { as: top.session, body: { role: "super-admin" } });
    expect(up.body.person).toMatchObject({ role: "super-admin" });
    const body = { kind: "password", secret, password: "another fine sentence" };
    expect((await town.call("POST", "/links/use", { body })).body.error).toBe("link");
  });

  test("a former administrator cannot come back with their own invitation", async () => {
    const [stays, goes] = [await town.join("stays", "admin"), await town.join("goes", "admin")];
    const { secret } = (
      await town.call("POST", "/links", {
        as: goes.session,
        body: { kind: "invitation", name: "Me again", role: "admin" },
      })
    ).body as unknown as { secret: string };
    const url = `/people/${goes.id}`;
    await town.call("PATCH", url, { as: stays.session, body: { archived: true } });
    expect((await town.call("POST", "/links/use", using(secret, "again"))).body.error).toBe("link");
  });
});

describe("the first super administrator", () => {
  const given = { SUPER_ADMIN_USERNAME: "The.Owner", SUPER_ADMIN_PASSWORD: PASSWORD };

  test("is made once from the settings, also when two servers start together", async () => {
    const own = await start();
    const made = await Promise.all([
      ensureSuperAdmin(own.sql, given),
      ensureSuperAdmin(own.sql, given),
    ]);
    expect(made.sort()).toEqual([false, true]);
    const body = { username: "the.owner", password: PASSWORD };
    const { body: answer } = await own.call("POST", "/session/local", { body });
    expect(answer.me).toMatchObject({ role: "super-admin", known: "the.owner" });
    // From now on the settings are neither needed nor looked at.
    for (const [name, password] of [
      ["", ""],
      ["other", "x"],
    ] as const) {
      const later = { SUPER_ADMIN_USERNAME: name, SUPER_ADMIN_PASSWORD: password };
      expect(await ensureSuperAdmin(own.sql, later)).toBe(false);
    }
    expect(await own.sql`select 1 from people`).toHaveLength(1);
    await own.end();
  });

  test("without one the server does not start, and says why", async () => {
    const own = await start();
    // An ordinary administrator is not enough.
    await own.join("taken.name", "admin");
    const wrong = [
      ["", "", "Set SUPER_ADMIN_USERNAME and SUPER_ADMIN_PASSWORD"],
      ["owner", "", "Set SUPER_ADMIN_PASSWORD"],
      ["", PASSWORD, "Set SUPER_ADMIN_USERNAME"],
      ["a b", PASSWORD, "SUPER_ADMIN_USERNAME needs"],
      ["owner", "tooshort", "SUPER_ADMIN_PASSWORD needs"],
      ["owner", "password12345", "easy to guess"],
      ["taken.name", PASSWORD, "Another account"],
    ] as const;
    for (const [name, password, why] of wrong) {
      const trying = ensureSuperAdmin(own.sql, {
        SUPER_ADMIN_USERNAME: name,
        SUPER_ADMIN_PASSWORD: password,
      });
      const { message } = await trying.then(
        () => new Error("it started"),
        (error: Error) => error,
      );
      expect(message).toContain(why);
      if (password) expect(message).not.toContain(password);
    }
    expect(await own.sql`select 1 from people where role = 'super-admin'`).toHaveLength(0);
    await own.end();
  });
});
