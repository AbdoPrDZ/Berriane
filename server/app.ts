import type { Server } from "node:http";
import Fastify, {
  type FastifyError,
  type FastifyReply,
  type FastifyRequest,
  type FastifyServerOptions,
} from "fastify";
import { ZodError, type z } from "zod";
import {
  byId,
  changeMe,
  changePerson,
  checkLink,
  findPeople,
  isAdmin,
  googleSignIn,
  localSignIn,
  makeLink,
  useLink,
  type Me,
  type Refusal,
  type Session,
} from "../src/data/account.ts";
import * as accounts from "./accounts.ts";
import type { Database } from "./database.ts";
import type { GoogleReader } from "./google.ts";
import { Refused } from "./refusal.ts";
import type { Settings } from "./settings.ts";
import { Throttle } from "./throttle.ts";

interface Parts {
  sql: Database;
  readGoogle: GoogleReader;
  settings: Pick<Settings, "SITE" | "PROXIES" | "FIREBASE_PROJECT" | "FIREBASE_KEY">;
  logger?: FastifyServerOptions["logger"];
}

/** A wrong field is named, but what was typed is not repeated. */
function read<Form extends z.ZodType>(form: Form, value: unknown): z.output<Form> {
  const { data, error } = form.safeParse(value ?? {});
  if (!error) return data;
  throw new Refused("invalid", { fields: fieldsOf(error) });
}
const fieldsOf = (error: ZodError) => [
  ...new Set(error.issues.map((issue) => issue.path.join(".")).filter(Boolean)),
];

export function buildApp({ sql, readGoogle, settings, logger = false }: Parts) {
  const app = Fastify<Server>({
    logger,
    bodyLimit: 32 * 1024,
    trustProxy: settings.PROXIES || false,
  });
  // Without this a form on a foreign page could send text that looks like JSON.
  app.removeContentTypeParser("text/plain");

  const safe = settings.SITE.startsWith("https:");
  const cookie = safe ? "__Host-berriane" : "berriane";
  const always = `Path=/; HttpOnly; SameSite=Lax${safe ? "; Secure" : ""}`;

  const secretOf = (request: FastifyRequest) =>
    request.headers.cookie
      ?.split(";")
      .map((one) => one.trim().split("="))
      .find(([name]) => name === cookie)?.[1];
  const enter = (reply: FastifyReply, { me, session }: accounts.SignedIn) => {
    const age = accounts.SESSION_DAYS * 24 * 60 * 60;
    reply.header("set-cookie", `${cookie}=${session}; Max-Age=${age}; ${always}`);
    return { me };
  };
  const leave = (reply: FastifyReply) =>
    reply.header("set-cookie", `${cookie}=; Max-Age=0; ${always}`);

  const signedIn = async (request: FastifyRequest): Promise<Me> => {
    const secret = secretOf(request);
    const me = secret && (await accounts.whoIs(sql, secret));
    if (!me) throw new Refused("sign-in");
    return me;
  };
  const admin = async (request: FastifyRequest): Promise<Me> => {
    const me = await signedIn(request);
    if (!isAdmin(me.role)) throw new Refused("forbidden");
    return me;
  };

  const names = new Throttle(5);
  const places = new Throttle(20);

  app.addHook("onRequest", async (request, reply) => {
    reply.header("cache-control", "no-store");
    const changes = request.method !== "GET" && request.method !== "HEAD";
    if (changes && request.headers.origin !== settings.SITE) throw new Refused("foreign");
  });

  app.setNotFoundHandler(() => {
    throw new Refused("missing");
  });
  app.setErrorHandler((error: FastifyError, request, reply) => {
    if (error instanceof Refused) return reply.code(error.status).send(error.answer);
    const status = error.statusCode ?? 500;
    // Wrong JSON, a wrong kind of content, or too much of it.
    if (status >= 400 && status < 500)
      return reply.code(status).send({ error: "invalid" } satisfies Refusal);
    // The message of a database error can hold what somebody typed, so it is not written down.
    const where = error.stack?.split("\n").filter((line) => /^\s+at /.test(line));
    request.log.error({ name: error.name, code: error.code, where }, "failed");
    return reply.code(500).send({ error: "failed" } satisfies Refusal);
  });

  app.get("/api/health", async (request, reply) => {
    try {
      await sql`select 1`;
      return { ok: true };
    } catch {
      request.log.error("the database cannot be reached");
      return reply.code(503).send({ ok: false });
    }
  });

  const { FIREBASE_PROJECT: project, FIREBASE_KEY: key } = settings;
  const google = project && key ? { project, key } : null;
  app.get("/api/session", async (request) => {
    const secret = secretOf(request);
    const me = secret ? await accounts.whoIs(sql, secret) : undefined;
    return { me: me ?? null, google } satisfies Session;
  });

  app.post("/api/session/google", async (request, reply) => {
    const { proof } = read(googleSignIn, request.body);
    return enter(reply, await accounts.signInGoogle(sql, await readGoogle(proof)));
  });

  app.post("/api/session/local", async (request, reply) => {
    const given = read(localSignIn, request.body);
    places.start(request.ip);
    names.start(given.username);
    const found = await accounts.signInLocal(sql, given);
    names.clear(given.username);
    places.takeBack(request.ip);
    return enter(reply, found);
  });

  app.delete("/api/session", async (request, reply) => {
    const secret = secretOf(request);
    if (secret) await accounts.endSession(sql, secret);
    return leave(reply).code(204).send();
  });

  app.post("/api/links/check", (request) =>
    accounts.readLink(sql, read(checkLink, request.body).secret),
  );
  app.post("/api/links/use", async (request, reply) =>
    enter(reply, await accounts.redeemLink(sql, read(useLink, request.body))),
  );

  app.get("/api/me", async (request) => ({ me: await signedIn(request) }));
  app.patch("/api/me", async (request) => {
    const { id } = await signedIn(request);
    return { me: await accounts.rename(sql, id, read(changeMe, request.body).name) };
  });
  app.post("/api/me/archive", async (request, reply) => {
    const { id } = await signedIn(request);
    await accounts.changeAccount(sql, id, id, { archived: true });
    return leave(reply).code(204).send();
  });

  app.get("/api/overview", async (request) => {
    await admin(request);
    return accounts.overview(sql);
  });

  app.get("/api/people", async (request) => {
    await admin(request);
    return accounts.listPeople(sql, read(findPeople, request.query));
  });
  app.patch("/api/people/:id", async (request) => {
    const me = await admin(request);
    const { id } = read(byId, request.params);
    return {
      person: await accounts.changeAccount(sql, me.id, id, read(changePerson, request.body)),
    };
  });

  app.get("/api/links", async (request) => {
    await admin(request);
    return { links: await accounts.openLinks(sql) };
  });
  app.post("/api/links", async (request, reply) => {
    const me = await admin(request);
    reply.code(201);
    return accounts.createLink(sql, me.id, read(makeLink, request.body));
  });
  app.delete("/api/links/:id", async (request, reply) => {
    const me = await admin(request);
    await accounts.takeBackLink(sql, me.id, read(byId, request.params).id);
    return reply.code(204).send();
  });

  return app;
}
