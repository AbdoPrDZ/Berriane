# Workflows

## Look at your work

`node scripts/shot.ts <folder> 1280 800 name=<page>#<view>` takes pictures of the development server, several at once. A view is
`orbit=x,z,turn,tilt,distance` or `fly=x,z,turn,tilt`, in metres and degrees. `midday#…` sets the light, `?bare#…` leaves the buttons out, `--high`
sets the level. For what a visitor sees, open the panel of a landmark too: it changes the view.

## Add or improve a landmark

1. Check every picture: is it really Berriane, and which state does it show? Write new files into the index of `assets/download/`.
2. `data/landmarks.json`: place, `site`, confidence, sources, `uncertain`. Never a guess.
3. `npm run geo`, so houses leave its ground free.
4. `ui/src/world/landmarks/<id>.ts` and `registry.ts`. Three levels of detail with one outline. Walls that stop people go into `barriers`.
5. Texts in three languages, `npm run facts`. Tamazight (`data/texts/ber.json`) only holds the words of buttons and titles, and lies over French.
6. Compare: `/dev/landmark?id=<id>`, `/dev/compare?photo=<id>`, from above, from the street, and through its panel on a wide and a small screen.
7. Finish as below.

If only the look of a place without a photograph became known, change `model` from `dedicated-plain` to `dedicated` and raise `appearance.confidence`, with the
new source.

## Bring a given model into the town

The model of an ordinary building needs no developer: an auditor presses "Look at it in the town, and publish" in the dashboard (`accounts.md`).
The steps here are for a model that is too heavy for that, or that should be a file of the page. They work for one house of the ksar. A model of a landmark
needs code of its own.

1. Look at the photographs of the contribution. Are the faces, number plates and names of people left out? Is it Berriane?
2. Put the file into `data/given/` and describe it in `data/given.json`. `at` is the place the contribution names; the house there keeps its outline.
   `near` lists the small parts, which are drawn only from close by.
3. `npm run given`. It checks the file, turns its colours and surfaces into those of the town, and gives the house the height of the model.
4. `npx vitest run given`, then look at it from the street and from above.
5. It counts as "given" in the evidence view. That says nobody has compared it with photographs. An accepted model is no source.
6. Put it on the server, then mark the contribution as built in the dashboard.

## Give a quarter more detail

`zones.changes` in `data/quarters.json` sets `fronts` or `simple` for an area. The rules for the look are in `ui/src/world/architecture/town/looks.ts` and
`bays.ts`. Then `npm run geo` and `npm run measure`.

## Change the tables, a route or a role

1. Tables: a new file with the next number in `server/migrations/`. Never change one that is on the VPS already: each runs only once.
   Say in the changelog of `README.md` what it does and what the owner has to do before it runs.
2. The form of what page and server send each other: `ui/src/data/account.ts`. New refusals and roles need their texts in three languages.
3. A new route asks `signedIn` or `admin` first. Add it to the list in the test "only administrators reach their routes".
4. `npm run db`, then `npm run test:server`. For the pages: build, then `npx playwright test account --project=chromium`.

## Finish a change

1. `npm run typecheck`, `lint`, `format:check`, `test`, `check:data`, `build` (with `check:sources`).
   `npm run test:server` when something in `server/` or `ui/src/data/account.ts` changed.
2. `npm run test:e2e` when the page changed; `npm run test:firefox` when programs for the graphics card or input changed.
3. `npm run measure` with nothing else running, when more is drawn than before.
4. Look at it.
5. Correct the documents that name what changed.
