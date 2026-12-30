import { randomUUID } from "node:crypto";
import type { Server } from "node:http";
import Fastify, {
  type FastifyError,
  type FastifyReply,
  type FastifyRequest,
  type FastifyServerOptions,
} from "fastify";
import { z, ZodError } from "zod";
import {
  byId,
  changeMe,
  changePerson,
  checkLink,
  findPeople,
  FACE,
  isAdmin,
  googleSignIn,
  localSignIn,
  makeLink,
  useLink,
  type Me,
  type Refusal,
  type Session,
} from "../ui/src/data/account.ts";
import {
  askPosition,
  changeContribution,
  findContributions,
  isTeam,
  mayPublish,
  PHOTO_LIMITS,
  publishContribution,
  sendContribution,
} from "../ui/src/data/contribution.ts";
import { MODEL_LIMITS } from "../ui/src/data/glb.ts";
import {
  changeMessage,
  changeServer,
  findMessages,
  sendMessage,
  type PublicNumbers,
} from "../ui/src/data/public.ts";
import { FORMS, type PublishedList } from "../ui/src/data/published.ts";
import * as accounts from "./accounts.ts";
import * as contributions from "./contributions.ts";
import type { Database } from "./database.ts";
import { diskOf, hasRoom, readFile, takeFile, type Store } from "./files.ts";
import type { GoogleReader } from "./google.ts";
import { cleanJpeg } from "./jpeg.ts";
import { Limit } from "./limit.ts";
import { packFace, unzip } from "./pack.ts";
import * as published from "./published.ts";
import { followLink } from "./position.ts";
import * as everybody from "./public.ts";
import { Refused } from "./refusal.ts";
import type { Settings } from "./settings.ts";
import { Throttle } from "./throttle.ts";

declare module "fastify" {
  interface FastifyInstance {
    /** Counts the public numbers anew the next time. */
    forget: () => void;
  }
}

interface Parts {
  sql: Database;
  store: Store;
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

export function buildApp({ sql, store, readGoogle, settings, logger = false }: Parts) {
  const app = Fastify<Server>({
    logger,
    bodyLimit: 32 * 1024,
    trustProxy: settings.PROXIES || false,
  });
  // Without this a form on a foreign page could send text that looks like JSON.
  app.removeContentTypeParser("text/plain");
  app.addContentTypeParser("application/octet-stream", { parseAs: "buffer" }, (_, body, done) =>
    done(null, body),
  );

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

  const team = async (request: FastifyRequest): Promise<Me> => {
    const me = await signedIn(request);
    if (!isTeam(me.role)) throw new Refused("forbidden");
    return me;
  };
  /** Contributing works without an account, too. */
  const maybeSignedIn = async (request: FastifyRequest) => {
    const secret = secretOf(request);
    return secret ? await accounts.whoIs(sql, secret) : undefined;
  };

  const sent = new Limit();
  /** In an hour, without and with an account. Somebody with one may send more: they are known. */
  const MOST = {
    file: [40, 120],
    all: [10, 30],
    message: [5, 10],
    position: [30, 60],
    face: [0, 20],
  } as const;
  const countSent = (request: FastifyRequest, me: Me | undefined, what: keyof typeof MOST) => {
    const [few, many] = MOST[what];
    if (me) sent.count(`${what} ${me.id}`, many);
    else sent.count(`${what} ${request.ip}`, few);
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
    if (status === 413) return reply.code(413).send({ error: "large" } satisfies Refusal);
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
    return { me: await accounts.changeOwn(sql, id, read(changeMe, request.body)) };
  });
  app.post("/api/me/archive", async (request, reply) => {
    const { id } = await signedIn(request);
    await accounts.changeAccount(sql, id, id, { archived: true });
    return leave(reply).code(204).send();
  });

  app.post(
    "/api/me/face",
    {
      bodyLimit: FACE.bytes,
      // Before the picture is read.
      onRequest: async (request) => {
        countSent(request, await signedIn(request), "face");
        if ((await diskOf(store)).isFull) throw new Refused("full");
      },
    },
    async (request) => {
      const { id } = await signedIn(request);
      const photo = Buffer.isBuffer(request.body) && cleanJpeg(request.body);
      if (!photo) throw new Refused("file");
      const me = await accounts.changeFace(sql, id, await packFace(photo.bytes));
      app.forget();
      return { me };
    },
  );
  app.delete("/api/me/face", async (request) => {
    const { id } = await signedIn(request);
    const me = await accounts.changeFace(sql, id, null);
    app.forget();
    return { me };
  });
  app.delete("/api/people/:id/face", async (request) => {
    const me = await admin(request);
    const person = await accounts.removeFace(sql, me.id, read(byId, request.params).id);
    app.forget();
    return { person };
  });
  app.get("/api/faces/:id", async (request, reply) => {
    const me = await maybeSignedIn(request);
    const picture = await everybody.readFace(sql, me, read(byId, request.params).id);
    return (
      reply
        .type("image/webp")
        .header("content-security-policy", "default-src 'none'; sandbox")
        .header("x-content-type-options", "nosniff")
        // Another picture gets another address. Only the own browser may keep it, and not for long, in case it is taken away.
        .header("cache-control", "private, max-age=3600")
        .send(picture)
    );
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

  /** Everybody asks for these on the home page, so they are only counted once in a minute. */
  const told: {
    numbers?: PublicNumbers;
    until: number;
    models?: PublishedList;
    modelsUntil: number;
  } = { until: 0, modelsUntil: 0 };
  app.decorate("forget", () => void (told.until = told.modelsUntil = 0));
  app.get("/api/public", async () => {
    if (!told.numbers || told.until < Date.now()) {
      told.numbers = await everybody.publicNumbers(sql, store);
      told.until = Date.now() + 60_000;
    }
    return told.numbers;
  });
  app.patch("/api/server", async (request, reply) => {
    const me = await signedIn(request);
    if (me.role !== "super-admin") throw new Refused("forbidden");
    await everybody.payServer(sql, me.id, read(changeServer, request.body));
    app.forget();
    return reply.code(204).send();
  });
  app.post("/api/visit", async (request, reply) => {
    try {
      // A family or a village can share one address.
      sent.count(`visit ${request.ip}`, 30);
      await everybody.countVisit(sql);
    } catch (error) {
      // Not worth telling anybody.
      if (!(error instanceof Refused)) throw error;
    }
    return reply.code(204).send();
  });
  app.post("/api/messages", async (request, reply) => {
    const me = await maybeSignedIn(request);
    const given = read(sendMessage, request.body);
    if (!given.website) {
      countSent(request, me, "message");
      await everybody.takeMessage(sql, me?.id ?? null, given);
    }
    return reply.code(201).send({ ok: true });
  });
  app.get("/api/messages", async (request) => {
    await admin(request);
    return everybody.listMessages(sql, read(findMessages, request.query));
  });
  app.patch("/api/messages/:id", async (request, reply) => {
    await admin(request);
    const { id } = read(byId, request.params);
    await everybody.markMessage(sql, id, read(changeMessage, request.body).done);
    return reply.code(204).send();
  });

  for (const [kind, { bytes }] of [
    ["photo", PHOTO_LIMITS],
    ["model", MODEL_LIMITS],
  ] as const)
    app.post(
      `/api/files/${kind}`,
      {
        bodyLimit: bytes,
        // Before the file is read, so a flood costs little.
        onRequest: async (request) => {
          countSent(request, await maybeSignedIn(request), "file");
          if (!(await hasRoom(sql, store))) throw new Refused("full");
        },
      },
      async (request, reply) => {
        if (!Buffer.isBuffer(request.body)) throw new Refused("file");
        const isZipped = kind === "model" && request.headers["content-encoding"] === "gzip";
        const file = isZipped ? await unzip(request.body) : request.body;
        const taken = await takeFile(sql, store, kind, file);
        reply.code(201);
        return taken;
      },
    );
  for (const small of [false, true])
    app.get(`/api/files/:id${small ? "/small" : ""}`, async (request, reply) => {
      const me = await signedIn(request);
      const file = await contributions.visibleFile(sql, me, read(byId, request.params).id);
      const takesZip = /\bgzip\b/.test(String(request.headers["accept-encoding"]));
      const { stream, type, bytes, zipped } = await readFile(store, file, { small, takesZip });
      if (bytes !== undefined) reply.header("content-length", bytes);
      if (zipped) reply.header("content-encoding", "gzip");
      return (
        reply
          .type(type)
          // Whatever is in it, it is never a page of ours.
          .header("content-security-policy", "default-src 'none'; sandbox")
          .header("x-content-type-options", "nosniff")
          .header(
            "content-disposition",
            file.kind === "model" ? `attachment; filename="${file.id}.glb"` : "inline",
          )
          .send(stream)
      );
    });

  app.post("/api/position", async (request) => {
    countSent(request, await maybeSignedIn(request), "position");
    return followLink(read(askPosition, request.body).link);
  });
  app.post("/api/contributions", async (request, reply) => {
    const me = await maybeSignedIn(request);
    const given = read(sendContribution, request.body);
    reply.code(201);
    // A robot is told that all is well.
    if (given.website) return { id: randomUUID() };
    countSent(request, me, "all");
    return contributions.send(sql, me?.id ?? null, given);
  });
  app.get("/api/contributions/mine", async (request) => {
    const { id } = await signedIn(request);
    return { contributions: await contributions.mine(sql, id) };
  });
  app.get("/api/contributions", async (request) => {
    await team(request);
    return contributions.list(sql, read(findContributions, request.query));
  });
  app.patch("/api/contributions/:id", async (request) => {
    const me = await team(request);
    const { id } = read(byId, request.params);
    return {
      contribution: await contributions.change(sql, me, id, read(changeContribution, request.body)),
    };
  });
  app.delete("/api/contributions/:id/files", async (request, reply) => {
    const me = await admin(request);
    await contributions.clear(sql, store, me.id, read(byId, request.params).id);
    app.forget();
    return reply.code(204).send();
  });

  /** Before anything is read, because making a preview costs work. */
  const publisher = async (request: FastifyRequest): Promise<Me> => {
    const me = await signedIn(request);
    if (!mayPublish(me.role)) throw new Refused("forbidden");
    return me;
  };
  const askForm = byId.extend({ form: z.enum(FORMS) });
  app.get("/api/contributions/:id/preview", async (request) => {
    const me = await publisher(request);
    const { id } = read(byId, request.params);
    const { model, status } = await published.preview(sql, store, me, id);
    return { model, status };
  });
  app.get("/api/contributions/:id/preview/:form", async (request, reply) => {
    const me = await publisher(request);
    const { id, form } = read(askForm, request.params);
    const { forms } = await published.preview(sql, store, me, id);
    return reply.type("application/octet-stream").send(forms[form]);
  });
  app.post("/api/contributions/:id/publish", async (request) => {
    const me = await publisher(request);
    const { id } = read(byId, request.params);
    const { from } = read(publishContribution, request.body);
    const contribution = await published.publish(sql, store, me, id, from);
    app.forget();
    return { contribution };
  });
  app.delete("/api/contributions/:id/publish", async (request) => {
    const me = await publisher(request);
    const contribution = await published.unpublish(sql, me, read(byId, request.params).id);
    app.forget();
    return { contribution };
  });

  app.get("/api/models", async (_, reply) => {
    // Everybody who opens the town asks for it. A minute later a change is seen.
    if (!told.models || told.modelsUntil < Date.now()) {
      told.models = { models: await published.listPublished(sql) };
      told.modelsUntil = Date.now() + 60_000;
    }
    reply.header("cache-control", "no-cache");
    return told.models;
  });
  app.get("/api/models/:id/:form", async (request, reply) => {
    const { id, form } = read(askForm, request.params);
    const shape = await published.publishedForm(sql, id, form);
    return (
      reply
        .type("application/octet-stream")
        .header("x-content-type-options", "nosniff")
        // The same id always has the same shape. Not for ever, because it can be taken out of the town.
        .header("cache-control", "public, max-age=86400")
        .send(shape)
    );
  });

  return app;
}
