import { randomBytes } from "node:crypto";
import { exportJWK, generateKeyPair, createLocalJWKSet, SignJWT } from "jose";
import type { Me, Role } from "../../src/data/account.ts";
import { createLink } from "../../server/accounts.ts";
import { buildApp } from "../../server/app.ts";
import { connect, migrate } from "../../server/database.ts";
import { googleReader } from "../../server/google.ts";

const SERVER =
  process.env.TEST_DATABASE_URL ?? "postgres://berriane:berriane@127.0.0.1:5434/berriane";
export const SITE = "http://localhost:5173";
export const PROJECT = "berriane-test";
export const PASSWORD = "seven palms by the wadi";

/** An empty database of its own, which is thrown away afterwards. */
export async function emptyDatabase() {
  const name = `test_${randomBytes(6).toString("hex")}`;
  const outside = connect(SERVER);
  await outside.unsafe(`create database ${name}`);
  const address = new URL(SERVER);
  address.pathname = name;
  const sql = connect(address.href);
  return {
    sql,
    address: address.href,
    end: async () => {
      await sql.end({ timeout: 1 });
      await outside.unsafe(`drop database ${name} with (force)`);
      await outside.end();
    },
  };
}

const pair = await generateKeyPair("RS256");
export const keys = createLocalJWKSet({
  keys: [{ ...(await exportJWK(pair.publicKey)), kid: "ours", alg: "RS256" }],
});

/** A proof like those of Firebase. `change` makes it a false one. */
export function proof(
  who: string,
  change: Record<string, unknown> = {},
  key: CryptoKey = pair.privateKey,
) {
  const now = Math.floor(Date.now() / 1000);
  return new SignJWT({
    iss: `https://securetoken.google.com/${PROJECT}`,
    aud: PROJECT,
    sub: `firebase-${who}`,
    iat: now - 10,
    exp: now + 3600,
    name: who,
    email: `${who}@example.org`,
    email_verified: true,
    firebase: { sign_in_provider: "google.com", identities: { "google.com": [`google-${who}`] } },
    ...change,
  })
    .setProtectedHeader({ alg: "RS256", kid: "ours" })
    .sign(key);
}

export async function start(site = SITE, key = "") {
  const database = await emptyDatabase();
  const { sql } = database;
  await migrate(sql);
  const written: string[] = [];
  const app = buildApp({
    sql,
    readGoogle: googleReader(PROJECT, keys),
    settings: {
      SITE: site,
      PROXIES: "loopback",
      FIREBASE_PROJECT: PROJECT,
      FIREBASE_KEY: key,
    },
    logger: { stream: { write: (line: string) => void written.push(line) } },
  });

  const call = async (
    method: "GET" | "POST" | "PATCH" | "DELETE",
    url: string,
    { as, body, from = site, ip = "10.0.0.1" }: Call = {},
  ) => {
    const answer = await app.inject({
      method,
      url: `/api${url}`,
      headers: {
        "x-forwarded-for": ip,
        ...(method !== "GET" && { origin: from }),
        ...(as && { cookie: `other=1; berriane=${as}` }),
      },
      ...(body !== undefined && { payload: body }),
    });
    const set = answer.headers["set-cookie"] as string | undefined;
    return {
      status: answer.statusCode,
      body: (answer.body ? answer.json() : undefined) as Answer,
      cookie: set,
      session: set?.match(/^berriane=([^;]+)/)?.[1],
    };
  };

  /** A local account with this role, already signed in. */
  const join = async (username: string, role: Role = "contributor") => {
    const link = await createLink(sql, null, { kind: "invitation", name: username, role });
    const { body, session } = await call("POST", "/links/use", {
      body: {
        kind: "invitation",
        secret: link.secret,
        name: username,
        username,
        password: PASSWORD,
      },
    });
    return { ...body.me!, session: session! };
  };

  return {
    app,
    sql,
    call,
    join,
    written,
    end: async () => {
      await app.close();
      await database.end();
    },
  };
}

interface Call {
  as?: string;
  body?: object;
  from?: string;
  ip?: string;
}
type Answer = Record<string, never> & {
  me?: Me;
  error?: string;
  seconds?: number;
  fields?: string[];
};
export type Town = Awaited<ReturnType<typeof start>>;
