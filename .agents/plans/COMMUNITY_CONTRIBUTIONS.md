# Plan: Photographs and 3D models from people

Design: [`../blueprints/COMMUNITY_CONTRIBUTIONS.md`](../blueprints/COMMUNITY_CONTRIBUTIONS.md).
Progress: [`../plans.progress/COMMUNITY_CONTRIBUTIONS.progress.md`](../plans.progress/COMMUNITY_CONTRIBUTIONS.progress.md).

## Ground rules

- The town works without the server, and loads nothing of this but links.
- No package but `tailwindcss` and `@tailwindcss/vite`. No file of a contributor in Git.
- What the page checks, the server checks again.

## Naming

| Thing | Name |
|---|---|
| Pages beside the town | `ui/src/site/`: `router.tsx`, `Layout.tsx`, `kit/`, `pages/`, `dashboard/`, `contribute/`, `home/` |
| Forms shared by page and server | `ui/src/data/contribution.ts` |
| Check of models, for both | `ui/src/data/glb.ts` |
| Request for the AI | `ui/src/data/request.ts` |
| Tables | `contributions`, `files` in `server/migrations/003-contributions.sql` |
| Settings | `FILES`, `FILES_LIMIT_GB` |

## Phase 1: Server

Files: `server/contributions.ts`, `files.ts`, `jpeg.ts`, `limit.ts`, `migrations/003-contributions.sql`, `ui/src/data/contribution.ts`, `glb.ts` (new), `server/app.ts`,
`settings.ts`, `main.ts`, `refusal.ts`, `ui/src/data/account.ts`.

- 1.1 Check of models: form of the file, size, triangles, surfaces.
- 1.2 Check of photographs, without what hides in them.
- 1.3 Taking, keeping, giving and removing files, with all limits.
- 1.4 Contributions: send, own ones, all of them, change the status.

Tests (`npm run test:server`, `npm test`): good and bad models and photographs; secrets work once; each route with each role and without an account; limits;
forgotten files go; hidden data of a photograph is gone.

Done when: the tests pass.

## Phase 2: The request and the page

Files: `contribute/index.html`, `ui/src/pages/contribute/`, `ui/src/data/request.ts` (new), `ui/vite.config.ts`, `data/texts/*.json`, `ui/src/data/schemas.ts`, `ui/src/ui/`.

- 2.1 Choosing the place: landmarks and the map with houses.
- 2.2 The request, from outline, heights, neighbours and texts.
- 2.3 Photographs: make smaller, show, send.
- 2.4 Models: guide, check, look at it in 3D on its outline, send.
- 2.5 Links from the town, texts in three languages.

Tests: `tests/unit/request.test.ts` (sides, directions, origin); `tests/e2e/contribute.spec.ts` (photographs and a model in the browser, three languages, small
screen, accessibility checker).

Done when: a model that follows a real request passes the check and stands right on its outline.

## Phase 3: The team

Files: `ui/src/pages/Review.tsx`, `Sent.tsx` (new), `dashboard.tsx`.

- 3.1 The list for the team, with pictures and the model in 3D.
- 3.2 Accept, reject, sort, built, remove files.
- 3.3 The own contributions, with status and note.

Tests: in `contribute.spec.ts` from sending to built, with an auditor and a developer.

Done when: a contribution goes the whole way in the browser.

## Phase 4: Docker and docs

Files: `Dockerfile`, `docker-compose.yml`, `docker/nginx.conf`, `.dockerignore`, `.env.*.example`, `README.md`, `.agents/context/`, `AGENTS.md`.

- 4.1 A volume for the files, larger requests only for them, and how to copy them away.
- 4.2 Readme, context, and what the VPS needs.

Tests: the whole way in Docker, also after the containers were made anew.

Done when: the owner can bring the VPS up to date with the readme.

## Phase 5: The pages for everybody

Files: `ui/index.html`, `town/`, `guide/`, `faq/`, `about/`, `contact/`, `ui/src/pages/home.tsx`, `info.tsx`, `Messages.tsx`, `ui/src/data/public.ts`, `root.ts`, `server/public.ts`,
`server/migrations/004-public.sql`, `scripts/hero.ts` (new), `ui/src/pages/Shell.tsx`, `Mine.tsx`.

- 5.1 The home page at `/`, the town at `/town/`, and old links that still work.
- 5.2 Guide, questions, about, contact, and one menu for all pages.
- 5.3 Public numbers, and visits without knowing anybody.
- 5.4 The setting for showing one's name.
- 5.5 Messages for the administrators.

Tests: `tests/server/public.test.ts`; `contribute.spec.ts` (all pages in three languages on a small screen, a name that appears, a message, old links, no server).

Done when: all of it works on the owner's computer.

## Phase 6: One application, and its look

Files: `ui/src/site/` (new, instead of `ui/src/pages/`), `scripts/zarbiya.ts` (new), `ui/src/data/position.ts`, `server/position.ts` (new), `ui/src/ui/Tools.tsx`, `ui/src/style.css`,
`ui/src/base.css`, `ui/vite.config.ts`.

- 6.1 Tailwind, and the pages as one application with a sign while something loads.
- 6.2 Dialogs, questions before what is hard to undo, notices.
- 6.3 The zarbiya: colours, ground and borders.
- 6.4 Names on the map, and places from Google Maps.
- 6.5 The home page with the flight in 3D, and movements for all widgets.
- 6.6 The town on a telephone.

Tests: `position.test.ts`; `account.spec.ts` and `contribute.spec.ts` (changing pages without loading, dialogs, a position); the browser tests of the town.

Done when: the owner has seen it on a computer and on a telephone.

## Phase 7: Name, language, sign and drone

| Task | What |
|---|---|
| 7.1 | The local name of the town, looked up, in all languages |
| 7.2 | Tamazight as the fourth language: `data/texts/ber.json` over French, letters for Tifinagh |
| 7.3 | The new sign, and the sign at the beginning: `ui/splash.html` |
| 7.4 | Telephones: only signs in the bars, and hidden bars while somebody walks |
| 7.5 | The drone of Pr's Land in place of its robot |

**Tests**: words of Tamazight exist in French with the same gaps; the sign is seen once; the button for the bars on a touch screen; the tests of walking.

**Done when**: the owner has seen it, and somebody who speaks Tamazight of the M'zab has read `ber.json`.

## Phase 8: Smaller files

Files: `server/pack.ts` (new), `server/files.ts`, `server/migrations/005-packed-files.sql` (new), `ui/src/data/server.ts`, `ui/src/site/dashboard/Given.tsx`.

- 8.1 Photographs as WebP, with a preview for lists.
- 8.2 Models zipped on the way and on the disk.
- 8.3 Files of the first version are packed once.

Tests: `contributions.test.ts` (sizes, previews, broken pictures, a small file with a huge one in it, old files).

Done when: the tests pass, and it works in Docker.

## Phase 9: How the server is

Files: `server/migrations/006-server.sql` (new), `server/files.ts`, `server/public.ts`, `ui/src/data/public.ts`, `ui/src/site/kit/ServerNow.tsx` (new),
`ui/src/site/dashboard/Server.tsx` (new), `ui/src/site/pages/Home.tsx`, `Contribute.tsx`.

- 9.1 No files from 98% of the disk on, and the page says so before somebody tries.
- 9.2 The day until which the server is paid, set by a super administrator.
- 9.3 The home page: state of the server, investors, open source.

Tests: `tests/server/disk.test.ts` (new), `contribute.spec.ts`, `account.spec.ts`.

Done when: the tests pass, and the owner has set the day.

## Phase 10: Several buildings together

Files: `server/migrations/007-buildings.sql` (new), `server/contributions.ts`, `ui/src/data/contribution.ts`, `spot.ts`, `request.ts`, `ui/src/site/contribute/`,
`ui/src/site/pages/Contribute.tsx`, `ui/src/site/dashboard/Given.tsx`, `Review.tsx`.

- 10.1 Which buildings share a wall, and the form with several of them.
- 10.2 Choosing them on the map and from the list.
- 10.3 One request and one model for all of them.
- 10.4 The dashboard names each of them.

Tests: `request.test.ts`, `contributions.test.ts`, `contribute.spec.ts`.

Done when: the tests pass, and the owner has tried it.

## Phase 11: Models go into the town without a developer

Needs phase 10. Design: "Published models" in the blueprint.

Files: `server/migrations/009-published.sql`, `server/published.ts`, `ui/src/data/shape.ts`, `ui/src/data/simpler.ts`, `ui/src/data/published.ts`, `ui/src/world/given/`,
`ui/src/ui/Given.tsx` (all new); `server/app.ts`, `server/contributions.ts`, `ui/src/data/contribution.ts`, `ui/src/data/worker.ts`, `ui/src/world/shapes/builder.ts`,
`ui/src/world/architecture/`, `ui/src/lighting/Lighting.tsx`, `ui/src/world/Skyline.tsx`, `ui/src/camera/Rig.tsx`, `ui/src/site/dashboard/Review.tsx`, `docker/nginx.conf`, `Dockerfile`.

- 11.1 Reading a GLB into the form of the town, and two simpler forms.
- 11.2 Server: preview, publish, unpublish, the public list.
- 11.3 The town: hide single houses in every level of detail, close the walls of their neighbours.
- 11.4 The town: load, choose, draw and stop at given models.
- 11.5 The mark, and the preview with its button.
- 11.6 The dashboard.
- 11.7 Limits, measured.

Tests: `tests/unit/published.test.ts`; `tests/server/published.test.ts` (roles, landmarks, two for one building, private files stay private, clearing, limits);
`tests/e2e/published.spec.ts` (preview, publish, seen by everybody, unpublish, the town without the server).

Done when: the tests pass, `npm run measure` keeps its limits with many published models, and the owner has published one.

## Every phase

- `npm run typecheck`, `lint`, `format:check`, `test`, `test:server`; with changes of the page `build` and the browser tests of accounts and contributions.

## Out of scope

- See the blueprint.
