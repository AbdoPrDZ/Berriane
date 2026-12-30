# Progress: Backend, database and accounts

Plan: [`../plans/COMMUNITY_BACKEND.md`](../plans/COMMUNITY_BACKEND.md).
Design: [`../blueprints/COMMUNITY_BACKEND.md`](../blueprints/COMMUNITY_BACKEND.md).

Tick a box when the task is done **and** its tests pass. Status per phase:
`not started` · `in progress` · `blocked` · `done`.

## Summary

| # | Phase | Status | Started | Finished |
|---|---|---|---|---|
| 1 | Server and database | done | 2026-12-26 | 2026-12-26 |
| 2 | Local accounts and links | done | 2026-12-26 | 2026-12-26 |
| 3 | Google accounts on the server | done | 2026-12-26 | 2026-12-26 |
| 4 | People and roles | done | 2026-12-26 | 2026-12-26 |
| 5 | The pages | done | 2026-12-26 | 2026-12-27 |
| 6 | Docker and the VPS | done | 2026-12-26 | 2026-12-27 |
| 7 | Docs and context | done | 2026-12-27 | 2026-12-27 |

## Phase 1: Server and database

- [x] 1.1 Add `fastify`, `postgres` and `jose`, and the commands.
- [x] 1.2 PostgreSQL for development, open only to this computer.
- [x] 1.3 Tables, and the numbered SQL files that make them.
- [x] 1.4 The server with `GET /api/health`, one form for all errors, and limits for size.
- [x] Tests of the plan
- [x] Done when: `npm run db` and `npm run server` start, and health answers.
- [x] Checks of "Every phase"

### Phase 1 notes

- 2026-12-26: PostgreSQL 17 listens on port 5434 of this computer only, beside databases of other projects.
- 2026-12-26: `npm run server` was started for real: tables made, health answers.
- The clean copy was not tried yet. That belongs to phase 7.

## Phase 2: Local accounts and links

- [x] 2.1 Passwords and secrets, kept only as hashes.
- [x] 2.2 Links: make, check, use once, take back, run out.
- [x] 2.3 Sessions: sign in, sign out, run out.
- [x] 2.4 Waiting after wrong tries.
- [x] 2.5 The command for the first administrator.
- [x] Tests of the plan
- [x] Done when: somebody can become the first administrator with the command alone and sign in.
- [x] Checks of "Every phase"

### Phase 2 notes

- 2026-12-26: tried on the real server too: the command prints a link, the server knows it, and its secret is not in the log.
- A password costs 32 MB and about a tenth of a second.

## Phase 3: Google accounts on the server

- [x] 3.1 Check the proof of Firebase.
- [x] 3.2 Make or find the account, and start a session.
- [x] Tests of the plan
- [x] Done when: all false proofs are refused.
- [x] Checks of "Every phase"

### Phase 3 notes

- 2026-12-26: eleven kinds of false proof are refused. The keys of the tests are our own. A real proof of Firebase was not tried yet, because
  there is no project (task 5.5).

## Phase 4: People and roles

- [x] 4.1 The own account: show, change the name, archive.
- [x] 4.2 For administrators: find people, change roles, archive, bring back.
- [x] 4.3 Protect the last administrator, also when two act at the same moment.
- [x] 4.4 Record what administrators do.
- [x] 4.5 The super administrator: the role, and the first one from the settings when the server starts.
- [x] Tests of the plan
- [x] Done when: no role reaches more than the blueprint says.
- [x] Checks of "Every phase"

### Phase 4 notes

- 2026-12-26: `npm run test:server` 27/27 for phases 1 to 4 together. Types, rules, format, data and build pass.
- 2026-12-26: `npm test` 186 passed, 1 failed, 2 skipped, twice. The failed one ("keeps its share of the budget" in `quarters.test.ts`) ran out of
  its 30 seconds (33.6 s) while the other tests ran beside it. Alone it passes. It uses nothing of the server. Its limit was not changed.
- 2026-12-27: task 4.5 added. `npm run test:server` 32/32, `npm test` 187 passed, `account.spec.ts` 6/6. Tried in Docker in a project of its own:
  without the two settings the server stops with a clear message, with them the super administrator is made and can sign in.

## Phase 5: The pages

- [x] 5.1 The page `/account/`, and a link to it in the town. It says so when the server cannot be reached.
- [x] 5.2 Open an invitation link, choose user name and password.
- [x] 5.3 The own account.
- [x] 5.4 The page `/dashboard/`: overview, people and invitations for administrators, own account.
- [x] 5.5 "Continue with Google", with `firebase` loaded only on `/account/`. Needs the Firebase project of the owner.
- [x] 5.6 Texts in Arabic, French and English, and a short text on privacy.
- [x] Tests of the plan
- [x] Done when: the owner has signed in both ways, and `npm run measure` keeps its limits.
- [x] Checks of "Every phase"

### Phase 5 notes

- 2026-12-26: `tests/e2e/account.spec.ts` 6/6 with the real server and a real database: invitation, joining, signing in and out, roles, archiving,
  new password, three languages at the size of a phone, accessibility checker, and the town without the server. It needs `npm run db`.
- 2026-12-26: "Continue with Google" opens the window of Google for the Firebase project of the owner. Closing it does no harm. Nobody has signed in
  with a real account yet, so 5.5 stays open.
- 2026-12-26: first built as a panel of the town, then moved to pages of its own as the owner asked. The town loads nothing of the accounts, and
  never asks the server. The six tests were written again for the pages: 6/6, 47 s instead of 2.3 minutes. `npm run test:server` 29/29.
- 2026-12-26: Firebase loaded the scripts of Google only after the click. On a slow line that took over 8 s, and the browser then opened no window.
  They are loaded before now (`src/pages/google.ts`, with an inner name of Firebase: check it when the package is updated). Tried six times: 0.3 to 2.4 s.
- 2026-12-26: four tests of the town ("colours the town", and three in `start.spec.ts`) need 34 to 40 s on this computer and run out of their 30 s.
  With `--timeout=120000` they pass. The three in `start.spec.ts` run out of time on the last commit too. Their limits were not changed.
- A longer bar of buttons hid the name of the old minaret on screens of 1280 points. A test found it. The bar is shorter there now.
- 2026-12-26: this computer (Core i3-1115G4) needs about 12 s until the first picture, with this version and with the last commit alike. The browser
  tests run into their time limits with four browsers at once. With `--workers=1` they do not. `npm run measure` was not compared with its limits,
  because they belong to another computer.
- 2026-12-27: the owner signed in with a real Google account and with an invitation link. Both work.
- 2026-12-27: all browser tests in one run: 36 passed (`--workers=1 --timeout=120000`).
- 2026-12-27: the town measured with this version and with the one before the accounts, on this computer: 67 draw calls and 358,136 triangles in both,
  usual picture 17.3 and 17.2 ms, slow picture 22.5 ms in both, download until the first picture 2.4 and 2.8 MB. So the accounts cost the town nothing. Two
  limits do not hold on this computer, before and after alike: usual picture (16.67 ms) and sharpness while moving (0.57 and 0.59 instead of 0.8). For
  this, `measure` had to wait longer than its 30 s for the page to load. That was changed only in a copy.

## Phase 6: Docker and the VPS

- [x] 6.1 An image for the server, without administrator rights. The database has no open port.
- [x] 6.2 nginx passes on `/api/` and limits requests.
- [x] 6.3 Copies of the database every night, 14 kept, and the way to bring one back.
- [x] 6.4 Steps for the VPS: address, HTTPS, settings, first administrator. Putting it there needs the word of the owner.
- [x] Tests of the plan
- [x] Done when: the whole site runs in Docker on the owner's computer, and the steps for the VPS are written.
- [x] Checks of "Every phase"

### Phase 6 notes

- 2026-12-26: tried in Docker with the password `p@ss/w:rd#%20x?&`: pages, first administrator, session, a false proof (the keys of Google are loaded), the
  address of the visitor behind a second web server, 400 requests at once (42 answered, the others told to wait), the town with the other three stopped.
- 2026-12-26: all accounts removed and brought back from a copy. Of 19 old copies and a new one, 14 stay.
- Found in the trial: the first copy was made before the tables and was empty. It waits for them now.
- The image of the server has 392 MB instead of 728, since what only the pages need is in `devDependencies`.
- 2026-12-27: the owner put the site on the VPS: https://berriane.duckdns.org, on Ubuntu, behind nginx with HTTPS. Looked at from outside: the three pages and
  health answer, HTTP leads to HTTPS, a foreign origin is refused, the cookie is `__Host-` and `Secure`, ports 8090, 8787 and 5432 are closed. The owner says
  that everything works. Not seen from outside: whether nginx there sends `X-Forwarded-For`, and whether copies are made.
- 2026-12-27: tried on a clean copy with Docker, see phase 7.

## Phase 7: Docs and context

- [x] 7.1 `README.md`: commands, settings, folders.
- [x] 7.2 `.agents/context/`: server, database, traps. `AGENTS.md` names this trio.
- [x] Done when: somebody new can start page, server and database with the readme alone.
- [x] Checks of "Every phase"

### Phase 7 notes

- 2026-12-27: a clean copy, with only what the readme says: `npm ci`, types, rules, build, `npm run server`, and the whole site in Docker with the super
  administrator, the first copy of the database, and the town with the server stopped. All of it worked.

## Decisions and deviations log

| Date | Phase | Change | Reason |
|---|---|---|---|
| 2026-12-26 | 1 | `PROXIES` holds addresses or networks, not a number | Fastify ignores a number, because it could be cheated. All visitors behind nginx would have waited together. A test found it |
| 2026-12-26 | 2 | `server/refusal.ts` and `server/link.ts` added | One form for all refusals, and one place for the address of a link |
| 2026-12-26 | 5 | `FIREBASE_KEY` and `GET /api/session` added | The page gets the settings of Firebase from the server, so the VPS needs no build of its own |
| 2026-12-26 | 5 | `/account/` and `/dashboard/` instead of a panel in the town | Asked for by the owner |
| 2026-12-26 | 6 | Settings in `.env.docker` with `--env-file`, and `DB_*` instead of `DATABASE_URL` | The owner gave the compose file of another project as the example |
| 2026-12-26 | 6 | `.env` is now `.env.local` | docker compose reads `.env` by itself, and took the password for development without a word |
| 2026-12-27 | 4 | Role `super-admin`, made from `SUPER_ADMIN_*` at the start. The command makes super administrators now, with `--super-admin` | Asked for by the owner |
| 2026-12-27 | 5 | Phase 5 is done although two limits of `npm run measure` do not hold on this computer | They did not hold before the accounts either, and the numbers are the same |
| 2026-12-30 | 5 | Pictures of people beside their names. Kept in the database, not in the folder of the files | Asked for by the owner. They are small, and the daily copy holds them. Everybody sees only the pictures of people who are named on the home page |

## Waiting on the user

- Read the Arabic texts of the accounts: `account` in `data/texts/ar.json`.
- On the VPS: look whether nginx sends `X-Forwarded-For`, and whether `backups/` holds a copy of today ("On a server" in `README.md`).
- Somebody with knowledge of Algerian law should look at decision 11, because the site is public now.
