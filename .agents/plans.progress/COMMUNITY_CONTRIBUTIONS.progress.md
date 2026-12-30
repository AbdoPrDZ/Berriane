# Progress: Photographs and 3D models from people

Plan: [`../plans/COMMUNITY_CONTRIBUTIONS.md`](../plans/COMMUNITY_CONTRIBUTIONS.md).
Design: [`../blueprints/COMMUNITY_CONTRIBUTIONS.md`](../blueprints/COMMUNITY_CONTRIBUTIONS.md).

Tick a box when the task is done **and** its tests pass. Status per phase:
`not started` · `in progress` · `blocked` · `done`.

## Summary

| # | Phase | Status | Started | Finished |
|---|---|---|---|---|
| 1 | Server | done | 2026-12-27 | 2026-12-27 |
| 2 | The request and the page | in progress (waiting on the user) | 2026-12-27 |  |
| 3 | The team | done | 2026-12-27 | 2026-12-27 |
| 4 | Docker and docs | done | 2026-12-27 | 2026-12-27 |
| 5 | The pages for everybody | done | 2026-12-27 | 2026-12-27 |
| 6 | One application, and its look | in progress (waiting on the user) | 2026-12-27 | |
| 7 | Name, language, sign and drone | in progress (waiting on the user) | 2026-12-27 | |
| 8 | Smaller files | done | 2026-12-27 | 2026-12-27 |
| 10 | Several buildings together | in progress (waiting on the user) | 2026-12-29 | |
| 11 | Models go into the town without a developer | in progress | 2026-12-30 | |

## Phase 1: Server

- [x] 1.1 Check of models: form of the file, size, triangles, surfaces.
- [x] 1.2 Check of photographs, without what hides in them.
- [x] 1.3 Taking, keeping, giving and removing files, with all limits.
- [x] 1.4 Contributions: send, own ones, all of them, change the status.
- [x] Tests of the plan
- [x] Done when: the tests pass.
- [x] Checks of "Every phase"

### Phase 1 notes

- 2026-12-27: `npm run test:server` 44/44 together with the accounts. A photograph with a hidden name and place comes out without them, with the same picture.

## Phase 2: The request and the page

- [x] 2.1 Choosing the place: landmarks and the map with houses.
- [x] 2.2 The request, from outline, heights, neighbours and texts.
- [x] 2.3 Photographs: make smaller, show, send.
- [x] 2.4 Models: guide, check, look at it in 3D on its outline, send.
- [x] 2.5 Links from the town, texts in three languages.
- [x] Tests of the plan
- [ ] Done when: a model that follows a real request passes the check and stands right on its outline.
- [x] Checks of "Every phase"

### Phase 2 notes

- 2026-12-27: an ordinary request has about 6,300 letters, so it fits beside photographs also in a small plan of an AI. Every landmark and 200 houses give a request without gaps.
- 2026-12-27: a block as wide and deep as the outline in the request of the town hall passes the check and stands on its outline (`contribute.spec.ts`). **Nobody has made a real building
  with an AI and real photographs yet.** That trial decides whether the request is good, so this phase stays open.
- Found on the way: pages in folders looked for the files of the town in the wrong place in a finished build. `src/data/root.ts` now says where the site begins.

## Phase 3: The team

- [x] 3.1 The list for the team, with pictures and the model in 3D.
- [x] 3.2 Accept, reject, sort, built, remove files.
- [x] 3.3 The own contributions, with status and note.
- [x] Tests of the plan
- [x] Done when: a contribution goes the whole way in the browser.
- [x] Checks of "Every phase"

### Phase 3 notes

- 2026-12-27: from sending to "Built into the town" with three people in three browsers.

## Phase 4: Docker and docs

- [x] 4.1 A volume for the files, larger requests only for them, and how to copy them away.
- [x] 4.2 Readme, context, and what the VPS needs.
- [x] Tests of the plan
- [x] Done when: the owner can bring the VPS up to date with the readme.
- [x] Checks of "Every phase"

### Phase 4 notes

- 2026-12-27: tried in Docker in a project of its own: a photograph of 3.2 MB, a file that is too large, a model, a contribution, all pages, the files after the server was
  made anew, and copying them out.

## Phase 5: The pages for everybody

- [x] 5.1 The home page at `/`, the town at `/town/`, and old links that still work.
- [x] 5.2 Guide, questions, about, contact, and one menu for all pages.
- [x] 5.3 Public numbers, and visits without knowing anybody.
- [x] 5.4 The setting for showing one's name.
- [x] 5.5 Messages for the administrators.
- [x] Tests of the plan
- [x] Done when: all of it works on the owner's computer.
- [x] Checks of "Every phase"

### Phase 5 notes

- 2026-12-27: the picture of the home page is taken from the town itself (`scripts/hero.ts`), so no photograph of somebody else is needed.

## Phase 6: One application, and its look

- [x] 6.1 Tailwind, and the pages as one application with a sign while something loads.
- [x] 6.2 Dialogs, questions before what is hard to undo, notices.
- [x] 6.3 The zarbiya: colours, ground and borders.
- [x] 6.4 Names on the map, and places from Google Maps.
- [x] 6.5 The home page with the flight in 3D, and movements for all widgets.
- [x] 6.6 The town on a telephone.
- [ ] Tests of the plan
- [ ] Done when: the owner has seen it on a computer and on a telephone.
- [ ] Checks of "Every phase"

### Phase 6 notes

- 2026-12-27: the flight draws 60 pictures in a second on this computer (Core i3-1115G4), also in the size of a telephone. A real telephone was not tried.
- 2026-12-27: a real short link of Google Maps was not tried, only answers made like those of Google.
- 2026-12-27: the owner found that text over the flight could not be read, and that the first drawing looked like a padlock. Both were made anew.
- 2026-12-27: the owner's computer has its animations turned off in Windows, so the pages showed almost no movement there. The home page now offers the flight all the same, and each
  page has a switch at its end.
- 2026-12-27: twenty photographs of carpets were looked at on Wikimedia Commons. Most show carpets of other regions, and none is used.

## Phase 7: Name, language, sign and drone

- [x] 7.1 The local name.
- [x] 7.2 Tamazight.
- [x] 7.3 The sign, and the sign at the beginning.
- [x] 7.4 Telephones.
- [x] 7.5 The drone.
- [x] Tests of the plan
- [ ] Done when: the owner has seen it, and somebody who speaks Tamazight of the M'zab has read `ber.json`.
- [x] Checks of "Every phase"

### Phase 7 notes

- 2026-12-27: the words in `ber.json` were written by an AI and are close to the standard language and Kabyle. Nobody from the M'zab has read them.
- 2026-12-27: the drone is made in code, so `figure.glb` and its tools are gone.

## Phase 8: Smaller files

- [x] 8.1 Photographs as WebP, with a preview.
- [x] 8.2 Zipped models.
- [x] 8.3 Files of the first version.
- [x] Tests of the plan
- [x] Done when: the tests pass, and it works in Docker.
- [x] Checks of "Every phase"

### Phase 8 notes

- 2026-12-27: tried in the image of the server, without rights and without a disk to write on: a noisy JPEG of 867 kB became 299 kB in 2.9 seconds.
- 2026-12-27: the files of the first version were only packed in a test, not on the VPS.

## Phase 9: How the server is

- [x] 9.1 No files from 98% of the disk on.
- [x] 9.2 The day until which the server is paid.
- [x] 9.3 The home page.
- [x] Tests of the plan
- [ ] Done when: the tests pass, and the owner has set the day.
- [x] Checks of "Every phase"

### Phase 9 notes

- 2026-12-27: a full disk was only tried with a made-up one in the tests.

## Phase 10: Several buildings together

- [x] 10.1 Which buildings share a wall, and the form with several of them.
- [x] 10.2 Choosing them on the map and from the list.
- [x] 10.3 One request and one model for all of them.
- [x] 10.4 The dashboard names each of them.
- [x] Tests of the plan
- [ ] Done when: the tests pass, and the owner has tried it.
- [ ] Checks of "Every phase"

### Phase 10 notes

- 2026-12-29: compared with the neighbours that the data of the ksar names: every wall longer than half a metre is found, and one pair more.
- 2026-12-30: on a slow computer some browser tests fail because of time, with the code from before this phase too: "the first visit begins with the sign", and those that wait 40 seconds for `data-quiet` (the town needs about 50 there, before and after this phase). Firefox and Docker were not checked.
- 2026-12-30: a button that was clicked no longer keeps the space bar and the arrows from the drone.

## Phase 11: Models go into the town without a developer

- [x] 11.1 Reading a GLB into the form of the town, and two simpler forms.
- [x] 11.2 Server: preview, publish, unpublish, the public list.
- [x] 11.3 Hide single houses, close the walls of their neighbours.
- [x] 11.4 Load, choose, draw and stop at given models.
- [x] 11.5 The mark, and the preview with its button.
- [x] 11.6 The dashboard.
- [ ] 11.7 Limits, measured.
- [x] Tests of the plan
- [ ] Done when: the tests pass, the limits hold, and the owner has published one.
- [ ] Checks of "Every phase"

### Phase 11 notes

- Checked on 2026-12-30: 63 server tests, the unit tests, and the browser tests of the town, the account, contributing and publishing in Chromium. On the slow
  computer some need longer waits. "The first visit begins with the sign" fails there, as before this phase.
- Not done yet: `npm run measure given` (11.7), Firefox, and the Docker build.

## Decisions and deviations log

| Date | Phase | Change | Reason |
|---|---|---|---|
| 2026-12-27 | 5 | Phase 5 added: home page, guide, questions, about, contact, numbers, names | Asked for by the owner while phase 2 was built |
| 2026-12-27 | 5 | The town moved from `/` to `/town/` | The home page needs the first address. Old links are led on |
| 2026-12-27 | 6 | Phase 6 added. `src/pages/` became `src/site/` | Asked for by the owner: Tailwind, one application, dialogs, the zarbiya, a 3D home page, names on the map |
| 2026-12-27 | 6 | One HTML file for all pages, instead of one for each | Asked for by the owner. The site no longer works in a subfolder |
| 2026-12-27 | 6 | The whole page side moved into `ui/`: `src/`, `public/`, `town/`, `index.html`, `vite.config.ts` | Asked for by the owner |
| 2026-12-27 | 6 | Two free design skills used (Modern UI Design, Landing Page Design) | The owner asked for a more modern look, with free skills only |
| 2026-12-27 | 7 | Phase 7 added | Asked for by the owner: a new sign, Tamazight, the local name, a sign at the beginning, clearer telephones, the drone |
| 2026-12-27 | 8 | Phase 8 added. `sharp` moved from the tools to the server | Asked for by the owner: smaller uploads and previews |
| 2026-12-27 | 9 | Phase 9 added | Asked for by the owner: the state of the server for everybody, investors, open source, no files on a full disk |
| 2026-12-27 | 9 | The code is under AGPL-3.0 | Chosen by the owner |
| 2026-12-29 | 10 | Phase 10 added | Asked for by the owner: several buildings in one contribution, only when they share walls |
| 2026-12-29 | 10 | The server only checks number and distance of the buildings | It knows no outlines. An auditor sees every contribution |
| 2026-12-30 | 11 | Phase 11 added. Decisions 4 and 5 changed, decision 23 added, one line of "Out of scope" removed | Asked for by the owner, after seeing the design |
| 2026-12-30 | 11 | Assumed: an auditor publishes alone | The owner was asked and has not answered. Unpublishing is quick |
| 2026-12-30 | 11 | Confirmed: an auditor publishes alone | Decided by the owner |
| 2026-12-30 | – | The project is called آت برقان, At Bergane, At Bergan. Tamazight keeps At Ibergan | Asked for by the owner for the three languages |

## Waiting on the user

- Set the day until which the server is paid: dashboard, "Server".

- Have somebody from Berriane read `data/texts/ber.json` and the name.
- Make one real building: choose it on `/contribute/`, give the request and photographs to an AI, and send the model. Say where people would get stuck.
- On the VPS, before this version: `client_max_body_size 12m;` in the site of nginx ("On a server" in `README.md`). Without it larger photographs are refused.
- Read the Arabic texts: `contribute`, `site`, `guide` and `faq` in `data/texts/ar.json`.
- Somebody with knowledge of the law should look at the sentence that contributors agree to (blueprint, open question 1).
