# Pages beside the town, and the server

Reasons, roles, routes and tables: blueprints of [the accounts](../blueprints/COMMUNITY_BACKEND.md) and of
[what people send](../blueprints/COMMUNITY_CONTRIBUTIONS.md). Commands: [`README.md`](../../README.md).

## Parts

- **The site** (`ui/src/site/`) is one application with Tailwind: `router.tsx` goes from page to page, `Layout.tsx` stays, `kit/` holds buttons, fields, dialogs and
  notices. Each page is a program of its own that is loaded when needed. All of them have one HTML file (`ui/index.html`), and the
  web server gives it for every address it does not know. A new page needs only a line in `LOAD` of the router.
- **`ui/src/site/home/scene.ts`** draws the flight of the home page: the real houses in a simple form, apart from the big program of the town.
- **The town** (`town/`, `ui/src/main.tsx`) asks the server for one thing, the published models (`ui/src/data/given.ts`), at most 5 seconds long, and works without an answer. It loads nothing of the others. A browser test checks this. `ui/src/base.css` is what all share.
- **`server/`**: `main.ts` starts, `app.ts` holds the routes, `accounts.ts` everything that touches the database. Node runs it without a compiler.
- **`ui/src/data/account.ts`** is shared: forms, roles, and who may manage whom (`isAdmin`, `mayManage`). The server may only import files from
  `ui/src/data/` that the `Dockerfile` copies.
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

## What people send

- A file is sent first (`/api/files/photo` or `model`) and gives a secret. The contribution takes files by their secrets. What nobody sends off goes after a day.
- **`ui/src/data/glb.ts`** checks models, in the page and on the server. **`ui/src/data/request.ts`** writes the request for the AI. What one demands, the other has to say: change
  both together. Its sentences are in English on purpose, because people give them back to the AI.
- A model has the axes of the town, and its origin is `at` of its contribution: building it in means moving it there, onto the ground.
  The names of its materials begin with those of `world/materials/layers.ts`.
- Several buildings in one contribution have to share walls: `shareWall` and `refusalOf` in `ui/src/data/spot.ts`. Then `buildings` holds each of them, `landmark` is empty, and `at`
  is the middle of them all. For one building `buildings` is empty. The server knows no outlines, so it only checks number and distance.
- `server/pack.ts` makes files small: photographs as WebP, one after the other, and models zipped. `/api/files/<id>/small` is the preview. The page sends models with
  `Content-Encoding: gzip`. `files.packed` is false for files of the first version, and the server packs those after it has started.
- Files are given only to the team and the sender, never as a page. The server draws and runs nothing of them.
- **Published models** (`server/published.ts`, table `published`): an auditor or administrator puts the model of an ordinary building into the town alone, never one
  of a landmark. The server reads its triangles (`readShape`), makes two simpler forms (`simpler`) and keeps the three in the database. Only these three are
  public, at `/api/models/`, under an id of their own. The file stays private. Publishing sets the contribution to "built", taking it out to "accepted".
  While it is published nobody can decide it anew. "Remove the files" takes it out, too. The list is kept for 60 seconds in memory.
- An accepted model is no source for how sure a landmark is. Rules 1, 2 and 8 of `AGENTS.md` hold for it, too.

- The picture beside a name (`faces`) is in the database, not in the folder of the files: 256 points wide, drawn anew by the page and by `packFace`. Who may see it is
  decided in `readFace` (`server/public.ts`), with the same rule `isNamed` as the list of names on the home page. Change both together.

## Traps

- Styles outside of a layer win over Tailwind. That is why `base.css` is imported into one, and why `ui/index.html` paints only `html`.
- The site has to stand at the top of its address, not in a subfolder: all addresses begin with `/`.
- `GET /api/public` also says how full the disk is and until when the server is paid. It is kept for a minute. Whether a file is taken (`hasRoom`) is always asked anew.
- Three web servers have limits for large files: nginx of the machine, nginx in Docker, and Fastify.
- `.env` must not exist: docker compose reads it by itself. Development has `.env.local`, Docker `.env.docker` with `--env-file`.
- What only the pages need belongs into `devDependencies`, or the image of the server doubles. `sharp` is a real dependency, because the server draws the previews with it.
- The address of a visitor goes through two web servers. The one with HTTPS has to send `X-Forwarded-For`, or all visitors share one limit.
- `SITE` must be exactly the address in the browser. Otherwise every change is refused as "foreign". With https the cookie has another name.
- `ui/src/site/google.ts` uses an inner name of Firebase, so the window of Google opens at once. Check it when `firebase` is updated.
- In tests, `start()` makes an empty database of its own and throws it away. It needs `npm run db`.
