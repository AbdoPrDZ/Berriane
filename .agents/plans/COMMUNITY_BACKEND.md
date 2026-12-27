# Plan: Backend, database and accounts

Design: [`../blueprints/COMMUNITY_BACKEND.md`](../blueprints/COMMUNITY_BACKEND.md).
Progress: [`../plans.progress/COMMUNITY_BACKEND.progress.md`](../plans.progress/COMMUNITY_BACKEND.progress.md).

## Ground rules

- The town works without the server after every phase.
- No other package than the four approved ones. No service with costs.
- No secret in Git, in a log, in an error message or in a test.
- Server tests use a real PostgreSQL, never a false one.
- `npm test` keeps working without Docker.

## Naming

| Thing | Name |
|---|---|
| Server | `server/`, started with `npm run server` |
| Forms shared by page and server | `ui/src/data/account.ts` |
| Tables | `people`, `links`, `sessions`, `events`, `migrations` |
| Database for development | `docker/dev.yml`, started with `npm run db` |
| Server tests | `tests/server/`, run with `npm run test:server` |
| First super administrator | `SUPER_ADMIN_USERNAME`, `SUPER_ADMIN_PASSWORD`. If none can sign in: `npm run invite -- --super-admin` |
| Settings | `.env.local`, `.env.docker`: `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `SITE`, `FIREBASE_PROJECT`, `FIREBASE_KEY`, `HOST`, `PORT`, `PROXIES`, `SUPER_ADMIN_USERNAME`, `SUPER_ADMIN_PASSWORD` |

## Phase 1: Server and database

Files: `server/main.ts`, `app.ts`, `settings.ts`, `database.ts`, `migrations/001-accounts.sql`, `docker/dev.yml`, `.env.example`,
`vitest.server.config.ts` (all new), `package.json`, `tsconfig.json`, `eslint.config.mjs`.

- 1.1 Add `fastify`, `postgres` and `jose`, and the commands.
- 1.2 PostgreSQL for development, open only to this computer.
- 1.3 Tables, and the numbered SQL files that make them.
- 1.4 The server with `GET /api/health`, one form for all errors, and limits for size.

Tests (`npm run test:server`): the tables are made once, also when two servers start together; health tells the truth; a foreign page and a
wrong form are refused.

Done when: `npm run db` and `npm run server` start, and health answers.

## Phase 2: Local accounts and links

Files: `server/secrets.ts`, `accounts.ts`, `throttle.ts`, `invite.ts`, `ui/src/data/account.ts` (all new), `server/app.ts`.

- 2.1 Passwords and secrets, kept only as hashes.
- 2.2 Links: make, check, use once, take back, run out.
- 2.3 Sessions: sign in, sign out, run out.
- 2.4 Waiting after wrong tries.
- 2.5 The command for the first administrator.

Tests: a link works once, also when used twice at the same moment; old and taken back links do nothing; a taken user name leaves the link
open; wrong and unknown names get the same answer; waiting works; nothing secret is in the database as it is.

Done when: somebody can become the first administrator with the command alone and sign in.

## Phase 3: Google accounts on the server

Files: `server/google.ts` (new), `server/app.ts`.

- 3.1 Check the proof of Firebase.
- 3.2 Make or find the account, and start a session.

Tests, with keys of our own: a good proof works, and twice gives the same account; wrong key, project, sender, time, way of signing in and
an unverified address are refused; a new account is always a contributor; without a Firebase project the route says it is off.

Done when: all false proofs are refused.

## Phase 4: People and roles

Files: `server/accounts.ts`, `server/app.ts`.

- 4.1 The own account: show, change the name, archive.
- 4.2 For administrators: find people, change roles, archive, bring back.
- 4.3 Protect the last administrator, also when two act at the same moment.
- 4.4 Record what administrators do.
- 4.5 The super administrator: the role, and the first one from the settings when the server starts (`002-super-admin.sql`).

Tests: each route for administrators with each role and without an account; an archived person is out at once and cannot sign in, and the
data stays; the last super administrator stays; an administrator cannot reach one; without one and without settings the server stops.

Done when: no role reaches more than the blueprint says.

## Phase 5: The pages

Files: `ui/src/pages/`, `account/index.html`, `dashboard/index.html`, `ui/src/base.css`, `ui/src/store/account.ts`, `ui/src/data/server.ts`, `tests/e2e/account.spec.ts` (new), `ui/src/ui/Tools.tsx`,
`data/texts/*.json`, `ui/src/data/schemas.ts`, `ui/vite.config.ts`.

- 5.1 The page `/account/`, and a link to it in the town. It says so when the server cannot be reached.
- 5.2 Open an invitation link, choose user name and password.
- 5.3 The own account.
- 5.4 The page `/dashboard/`: overview, people and invitations for administrators, own account.
- 5.5 "Continue with Google", with `firebase` loaded only on `/account/`. Needs the Firebase project of the owner.
- 5.6 Texts in Arabic, French and English, and a short text on privacy.

Tests: the ways above in a browser, in three languages, with the keyboard and on a small screen; accessibility checker; without the server
the town works.

Done when: the owner has signed in both ways, and `npm run measure` keeps its limits.

## Phase 6: Docker and the VPS

Files: `Dockerfile`, `docker-compose.yml`, `.dockerignore`, `docker/nginx.conf`, `docker/backup.sh`, `.env.docker.example` (new).

- 6.1 An image for the server, without administrator rights. The database has no open port.
- 6.2 nginx passes on `/api/` and limits requests.
- 6.3 Copies of the database every night, 14 kept, and the way to bring one back.
- 6.4 Steps for the VPS: address, HTTPS, settings, first administrator. Putting it there needs the word of the owner.

Tests: `docker compose up` on a clean copy; sign in through nginx; stop the server and look at the town; bring back a copy.

Done when: the whole site runs in Docker on the owner's computer, and the steps for the VPS are written.

## Phase 7: Docs and context

- 7.1 `README.md`: commands, settings, folders.
- 7.2 `.agents/context/`: server, database, traps. `AGENTS.md` names this trio.

Done when: somebody new can start page, server and database with the readme alone.

## Every phase

- `npm run typecheck`, `lint`, `format:check`, `test` and `test:server` pass.
- When the page changed: `npm run build` and `npm run test:e2e`.

## Out of scope

- Contributions: their own trio.
- Joining a Google and a local account.
