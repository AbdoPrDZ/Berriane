# Blueprint: Photographs and 3D models from people, and the pages for everybody

Status: **decided, in progress** (see the progress file).
Builds on [`COMMUNITY_BACKEND.md`](COMMUNITY_BACKEND.md) and [`BERRIANE.md`](BERRIANE.md). Rewritten from
`draft/berriane-community-contributions-blueprint.md` (2026-12-27), which stays as it is. Code always wins over this document.

## Goal

Anybody who knows Berriane can choose a building and send photographs of it, or a 3D model that an AI made from their photographs. The page
writes the request for the AI, with everything the project knows about that building. The team checks what comes, sorts it, and builds it into
the town.

## Why

- Many buildings have no photograph, or only one side is known: [`BERRIANE.next.md`](BERRIANE.next.md), 1 and 3. People who live there can take one in a minute.
- Few people can build a 3D model. An AI can, but without the outline, the size, the directions and our rules it makes a building that looks
  nice and does not fit.

## Decided

User decisions, 2026-12-27:

1. **Everything is stored on the VPS.** No links to Google Drive or other services.
2. **It begins with photographs and 3D models**, only in kinds of files that the project can use.
3. **The page shows people how to make a 3D model with an AI**, for example Claude. They copy a finished text and give it to the AI together with
   their photographs. The text holds all that is needed for a good result that is easy to use and to build in.
4. **An auditor accepts or rejects and sorts. A developer marks what is built into the town.** Changed by 23 for models of ordinary buildings.
5. **At first only the team sees what was sent.** Nothing appears on the public page by itself. Changed by 23: a published model is public. Still nothing
   appears without a person who approved it.
6. From the accounts, 2026-12-26: **people can contribute without an account**, but then they cannot follow it.
7. **There is a home page** that describes the project, and pages for a guide, questions, about and contact.
8. **The home page shows public numbers**: visits, contributors, auditors, developers.
9. **Everybody decides in their settings whether their name is shown in public.**
10. **The pages beside the town use Tailwind CSS and are one application**: going from one to another loads nothing anew, and shows a sign while it
    happens. Dialogs, notices and movements belong to it. (`tailwindcss` and `@tailwindcss/vite` are approved with this.)
11. **The look follows the zarbiya of the M'zab, and of no other region.** The owner approved the woven pattern as the background. No text speaks of it.
12. **The pages use the whole width of the screen.**
13. **The home page begins with an animated flight in 3D that follows the scroll bar.** Widgets come with a movement.
14. **The map for choosing a place shows names**, and a place can come from Google Maps, as a link or as numbers.
15. **The town is easy to use and to read on a telephone.** While somebody walks there, the bars are hidden behind one button.
16. **The site is called آت برقان in Arabic, At Bergane in French, At Bergan in English, and At Ibergan, ⴰⵜ ⵉⴱⴻⵔⴳⴰⵏ in Tamazight.** The owner chose the first three spellings on 2026-12-30. Before, it was At Ibergan, آت إبرڨان everywhere. The owner asked for the local name, and to have it looked up. Texts still say Berriane and بريان. Sources: end of
    `BERRIANE.research.md`.
17. **Tamazight is the fourth language.** Buttons and titles are translated, longer texts are shown in French until somebody translates them.
18. **The sign is the old minaret before the sun, in a woven diamond.** It is woven on the screen on the first visit and on the way into the town.
19. **What is sent is kept small, and photographs have a preview of low quality.** A photograph becomes WebP with at most 2560 points, and a second one with 480 for
    lists. Models are zipped on the way and on the disk. The file as the camera made it is not kept.
20. **Everybody sees how the server is**: how full its disk is, and until when it is paid. A super administrator sets that day. The home page asks for investors, and says that the
    project is open source, with a link to GitHub. The code is under AGPL-3.0 (`LICENSE`).
21. **From 98% of the disk on nobody can send files.** Everything else goes on.
22. **One contribution can be about several buildings, when they share walls** (2026-12-29). Each one has to touch another one that is chosen.
23. **A model of an ordinary building can go into the town without a developer** (2026-12-30). An auditor looks at it in the real town, beside its neighbours, and
    publishes it. "Unpublish" brings the generic house back. Landmarks stay with a developer, also when only one building of a group is a landmark. The reason: building
    each model in by hand does not scale, and an ordinary house needs no sources, marks or confidence levels of its own. This replaces the old line "putting an accepted
    model into the town by itself" under "Out of scope".

Assumption, not a decision of the owner: **an auditor publishes alone**, without an administrator who confirms. The owner was asked and has not answered yet. It was chosen
because unpublishing is quick. It is one rule, `mayPublish` in `ui/src/data/contribution.ts`.

Choices made while designing (changeable without asking):

- **Photographs: JPEG, PNG or WebP are chosen, JPEG is stored.** The browser makes each one at most 2560 points long before it is sent. This saves
  space, and removes what a telephone hides in the file, like the place and the name of its owner. The server removes it again, because a page can be cheated.
- **3D models: only GLB.** One file, an open standard, and the page reads it already. No other files beside it.
- **A model uses the axes of the town**: metres, y up, x east, z south, and 0,0,0 on the ground in the middle of the building's outline. Then building it in means
  moving it to its place, without turning or scaling.
- **A model has no pictures on it, only named surfaces** (`render`, `stone`, `wood` ...). They are the names of the surfaces of the town, so a contributed
  building stands in the same light and has the same grain as its neighbours.
- **The page checks a model before it is sent**, and says what is wrong in words that can be copied back to the AI. The server makes the same check, with the same code.
- **The request is in English**, whatever the language of the page, because AIs follow long technical texts best like this. It tells the AI to answer in the
  language of the person.
- **The AI has two ways to give the file**: it writes the GLB itself if it can run programs. Otherwise it writes one web page with a button that saves the GLB.
- **Sorting** has three words: for the town, only to look at, history.
- **A shared wall** is at least 0.5 m long, with at most 0.6 m between the two outlines, because outlines of different maps never meet exactly. A building that stands inside another one
  counts, too. At most 6 buildings, together not longer than 250 m. Only the page looks at the walls. The server knows no outlines and only checks number and distance.
- **Several buildings are one model**, with its origin in the middle of them all.
- **No drafts and no editing.** Whoever has something better sends it again.
- **The home page is at `/`, and the town moved to `/town/`.** Old links to a view (`/#orbit=...`) lead there by themselves.
- **Nobody's name is shown unless they say so.** A contributor also needs one accepted contribution, because otherwise anybody could write something into the
  home page with their name. The Google address and the user name are never shown.
- **Visits are counted without knowing anybody**: the browser says it once a day, and the server only keeps one number for each day. The town itself does not
  count them, so visits that go straight to `/town/` are not counted.
- **Contributors** are people with an account who sent something that was not refused, and not all accounts.
- **Contact is a form.** The project has no email. Messages stand in the dashboard of the administrators, with a way to answer if somebody gave one.
- **The pattern is drawn by `scripts/zarbiya.ts`**, after photographs of white carpets of the M'zab that the owner showed. Those photographs have no known licence, so none
  of them is part of the site.
- **The town in the flight is the real one**: its houses, ground and palms, in a simple form. It is no second model of the town. Whoever wants no movement, or has
  no WebGL 2, sees a picture.
- **The town keeps its own style and program.** It shares only colours and letters with the pages, so it does not get heavier.
- **One HTML file for all pages beside the town** (asked for by the owner, 2026-12-27; before, each page had one). The web server gives it for every address it
  does not know. So the site no longer works in a subfolder.
- **Movement can be chosen on the page.** Whoever's computer asks for little movement gets a picture and soft changes, and a button for the flight.
- **Short links of Google Maps are followed by our server**, because a browser may not. It asks only Google, reads only the address the link leads to, and stops after four steps.
- **No other package.** The way from page to page and the dialogs are small enough to write, and the browser helps with both.

## Published models

- **What is published is a copy.** The server turns the GLB into the packed form of the town (`ui/src/core/given.ts`) in three levels of detail, and keeps it in the table
  `published`. The file that was sent stays private. Unpublishing deletes the copy.
- **Limits**: at most 10,000 triangles to be published. The two simpler forms have at most 2,000 and 400. They are made by joining corners that lie close together, with
  our own code and no new package. All given models together show at most 90,000 triangles at once, the nearest first, in one drawing.
- **The town asks for the list once it is there**, waits at most 5 seconds, and never needs it. Without an answer it is the town with its generic houses.
- **A generic house goes only when its model is really there.** Before that, beyond 1,200 m, and when too much would be shown, the generic house stands. So no gap ever shows.
- Houses are found by the stored places (`at`, or each of `buildings`), with the same code as on the page "Contribute". Neighbours get the piece of wall back that the
  generic house had covered.
- **Walls to stop at** are the outlines of the replaced houses, as high as the model is there.
- **Two models for one building**: the server refuses the second one until the first is unpublished. If outlines change later and two still meet, the older one stays.
- **On a landmark nothing is shown.** The server refuses when a landmark was named. The town also leaves out what stands on the ground of a landmark.
- **The mark** "Contributed model, not verified" hangs over the models near the visitor, with the name to thank if one was given. The evidence view has the kind "given".
- **Status**: publishing makes a contribution "built", and unpublishing makes it "accepted". Only `mayPublish` may change it while it is published.
- The large shade of the town is worked out with the simplest form of the published models. The one near the visitor is always right.

## How it goes

1. "Contribute" in the town, or a link beside a landmark, opens `/contribute/`.
2. The person chooses the place: a landmark from the list, or any house on the map. With "Several buildings that share walls" the map shows which ones can be added.
3. **Photographs**: choose up to 8, say when they were taken if known, write what they show, send.
4. **3D model**: three steps. Copy the request. Give it to an AI with photographs of each side. Put the file it gives into the page, which shows it in 3D on the outline
   of the building, beside a person, and says whether it fits. Then send.
5. The person agrees that they took the pictures or may give them, and may give a name to be thanked by.
6. The team sees it in the dashboard. With an account the person follows it there: received, accepted or not, built into the town, and a sentence from the team.

## The request for the AI

It holds, each part only when known:

- What the project is, and that honesty comes first: what no photograph shows stays plain and is listed.
- The building: names, kind, what the project says about its look and what is uncertain.
- The outline in metres from the origin, and for each side: length, direction it looks to, and whether a street or a neighbour is there.
- Heights: ground at each corner, today's height in our model and that it is an estimate.
- What to do first: look at all photographs, say which side each shows, ask at most five questions, then build.
- Rules for the form: axes, origin, triangles, surfaces and their names, real depth for doors and windows, no people, cars, plants or ground.
- What to hand over, and what to check before.

## Data and interfaces

### Tables

`contributions`: `id`, `kind` (`photos`, `model`), `landmark` (id or empty), `x`, `z` (metres of the town; the origin of a model), `buildings` (each with landmark and place, when there are several), `words`, `taken` (when, in own words), `credit`,
`person` (empty without an account), `status` (`received`, `accepted`, `rejected`, `built`), `sort` (`town`, `reference`, `history`), `note` for the person, `created_at`, `cleared_at`.

`published`: `contribution`, `file`, `fine`, `middle`, `far` (packed shapes), `about` (triangles, height), `who`, `created_at`.

`files`: `id`, `secret` (hash, until it belongs to a contribution), `contribution`, `kind` (`photo`, `model`), `bytes`, `about` (what the check found), `created_at`. The files
themselves lie in the folder `FILES`, under their id.

`events` also says what happened to a contribution.

`server`: one row, with the last day that is paid.

`visits`: day and number. `messages`: text, how to answer, person, when it was done. `people.public`: whether the name may be shown.

### Routes

| Route | Who | Does |
|---|---|---|
| `POST /api/files/photo`, `/api/files/model` | All | Takes one file, checks it, and gives a secret for it |
| `POST /api/contributions` | All | Makes a contribution from the secrets of its files, a place and a text |
| `GET /api/contributions/mine` | Account | The own ones, with status and note |
| `GET /api/contributions` | `auditor`, `developer`, administrators | All, by status |
| `PATCH /api/contributions/:id` | `auditor`: accept, reject, sort. `developer`: built or not. Administrators: both | Changes the status |
| `DELETE /api/contributions/:id/files` | Administrators | Removes the files for good. The record stays |
| `GET /api/contributions/:id/preview`, `.../preview/:form` | `auditor`, administrators | The model as the town would show it |
| `POST`, `DELETE /api/contributions/:id/publish` | `auditor`, administrators | Puts it into the town, or takes it out |
| `GET /api/models`, `GET /api/models/:id/:form` | All | The list of published models, and one of their three forms |
| `GET /api/files/:id` | The team, and whoever sent it | The file |
| `GET /api/public` | All | Numbers, the names of those who want to be seen, and how the server is |
| `PATCH /api/server` | Super administrators | Says until when the server is paid |
| `POST /api/visit` | All | Counts one visit |
| `POST /api/position` | All | Finds the position behind a short link of Google Maps |
| `POST /api/messages` | All | Sends a message, 5 in an hour, 10 with an account |
| `GET /api/messages`, `PATCH /api/messages/:id` | Administrators | Reads messages, marks them as done |

### Limits

| What | Limit |
|---|---|
| Photograph | 6 MB after the browser made it smaller, 8 in one contribution. Kept as WebP |
| Model | 10 MB, 100,000 triangles. Above 20,000 it warns |
| One address without an account | 40 files and 10 contributions in an hour |
| One account | 120 files and 30 contributions in an hour |
| All files | `FILES_LIMIT_GB`, usually 5. Nothing is taken either when 98% of the disk is used, or less than 1 GB is left |
| Files that nobody sent off | Removed after a day |

### Settings

`FILES` (folder) and `FILES_LIMIT_GB`.

## Risks

| Risk | Mitigation |
|---|---|
| Dangerous files | Only two kinds, checked by their content. Files are never run, are named by us, and are given only to the team and the sender, as a picture or a download, never as a page |
| Robots and floods | Limits for each address and in total, a hidden field, nothing appears in public |
| Pictures of people, or works of others | The page says what not to send, and asks for agreement. An auditor looks at everything. An administrator can remove files |
| The AI invents parts | The request forbids it and asks for a list of guesses. The auditor compares with photographs. Rule 2 of `AGENTS.md` still holds: a model alone raises no confidence |
| Somebody publishes something wrong or bad | Only the team can, after seeing it in the town. Unpublishing takes effect for everybody who opens the town after a minute |
| Many models make the town slow | Limits above, measured with `npm run measure` |
| The AI turns or scales the building wrongly | The page puts the model on the real outline beside a person, and measures it |
| A web server before ours allows only 1 MB | The readme says which line it needs. The page says that the file is too large, instead of a general mistake |
| The disk is lost | The files have to be copied away together with `backups/`. The readme says how |

## Alternatives considered

- **OBJ, FBX, STL, BLEND**: units, axes and surfaces are unclear in them, or a program is needed to read them.
- **Pictures on the model**: AIs make them badly, they weigh much, and they would stand in another light than the town.
- **An AI on our server**: costs money for each model.
- **Links to Drive**: decided against by the owner. They break, and nobody can check them.

## Out of scope

- Showing photographs in public, comments, notifications, points or ranks.
- A place and direction for each photograph. The text can say it. It comes when it is missed.
- Publishing models of landmarks. A developer builds them in, because they have sources, marks for what is uncertain and confidence levels.
- Plans, measurements and stories without a picture.

## Open questions

None that stop the work. For the owner, before many people send something:

1. **Under which terms does the project get the works?** Built now: "I made this or may give it, and the project may keep, change and publish it, with my name if I
   gave one." Somebody with knowledge of the law should look at this sentence.

## Success criteria

- Somebody without knowledge of 3D gets from choosing a building to a model that passes the check, with one text to copy.
- A model made after the request stands on the right place, turned right and in the right size, when it is only moved to its origin.
- No file can be reached by somebody who is neither of the team nor its sender.
- The town works without the server, with its generic houses.
- Without the server the home page still tells everything but the numbers.
