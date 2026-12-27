# Accounts

Reasons, roles, routes and tables: [blueprint](../blueprints/COMMUNITY_BACKEND.md). Commands: [`README.md`](../../README.md).

## Parts

- **Three pages, one build**: `index.html` (the town), `account/` and `dashboard/` (`src/pages/`). The town never asks the server and loads nothing
  of the accounts. A browser test checks this. `src/base.css` is what all three share.
- **`server/`**: `main.ts` starts, `app.ts` holds the routes, `accounts.ts` everything that touches the database. Node runs it without a compiler.
- **`src/data/account.ts`** is shared: forms, roles, and who may manage whom (`isAdmin`, `mayManage`). In the image of the server it is the only file
  from `src/`. If the server needs another one, add it to the `Dockerfile`.
- The page hides what a role may not do, but only the server decides.

## Start of the server

Tables are brought up to date (`migrate`), then `ensureSuperAdmin` looks for a super administrator, then it listens. If there is none and
`SUPER_ADMIN_*` is missing or not usable, it stops. An ordinary administrator does not count.

## Rules that hold it together

- Google only proves who somebody is. After that both kinds of account have the same session of ours.
- Secrets of sessions and links are stored only as hashes, and shown once.
- Whatever changes administrators takes the lock `LOCKS.admins` first, so the last super administrator stays also when two act at once.
- Somebody who is archived or gets a lower role loses the links they made. Every change of a role ends open links for that person's password.
- Accounts are never deleted. Nothing in the code may do it.
- Errors name fields and settings, never their values. Messages of the database are not logged, because they can hold what somebody typed.

## Traps

- `.env` must not exist: docker compose reads it by itself. Development has `.env.local`, Docker `.env.docker` with `--env-file`.
- What only the pages need belongs into `devDependencies`, or the image of the server doubles.
- The address of a visitor goes through two web servers. The one with HTTPS has to send `X-Forwarded-For`, or all visitors share one limit.
- `SITE` must be exactly the address in the browser. Otherwise every change is refused as "foreign". With https the cookie has another name.
- `src/pages/google.ts` uses an inner name of Firebase, so the window of Google opens at once. Check it when `firebase` is updated.
- In tests, `start()` makes an empty database of its own and throws it away. It needs `npm run db`.
