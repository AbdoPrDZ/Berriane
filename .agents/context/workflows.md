# Workflows

## Look at your work

`node scripts/shot.ts <folder> 1280 800 name=<page>#<view>` takes pictures of the development server, several at once. A view is
`orbit=x,z,turn,tilt,distance` or `walk=x,z,turn,tilt`, in metres and degrees. `midday#…` sets the light, `?bare#…` leaves the buttons out, `--high`
sets the level. For what a visitor sees, open the panel of a landmark too: it changes the view.

## Add or improve a landmark

1. Check every picture: is it really Berriane, and which state does it show? Write new files into the index of `assets/download/`.
2. `data/landmarks.json`: place, `site`, confidence, sources, `uncertain`. Never a guess.
3. `npm run geo`, so houses leave its ground free.
4. `src/world/landmarks/<id>.ts` and `registry.ts`. Three levels of detail with one outline. Walls that stop people go into `barriers`.
5. Texts in three languages, `npm run facts`.
6. Compare: `/dev/landmark?id=<id>`, `/dev/compare?photo=<id>`, from above, from the street, and through its panel on a wide and a small screen.
7. Finish as below.

If only the look of a place without a photograph became known, change `model` from `dedicated-plain` to `dedicated` and raise `appearance.confidence`, with the
new source.

## Give a quarter more detail

`zones.changes` in `data/quarters.json` sets `fronts` or `simple` for an area. The rules for the look are in `src/world/architecture/town/looks.ts` and
`bays.ts`. Then `npm run geo` and `npm run measure`.

## Finish a change

1. `npm run typecheck`, `lint`, `format:check`, `test`, `check:data`, `build` (with `check:sources`).
2. `npm run test:e2e` when the page changed; `npm run test:firefox` when programs for the graphics card or input changed.
3. `npm run measure` with nothing else running, when more is drawn than before.
4. Look at it.
5. Correct the documents that name what changed.
