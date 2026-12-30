# Data

## Coordinates

One unit is one metre. Origin 32.83 N, 3.765 E in the middle of the ksar. `x` east, `y` up in metres above the sea, `z` **south**. A point on
the map is `[x, z]`. The camera's `turn` goes from north towards east; `tilt` is positive when it looks down. Rings of houses run clockwise.
Degrees exist only in `data/landmarks.json`; `core/place.ts` converts them.

## What depends on what

```text
data/corrections, open-land, quarters, plants, landmarks (site)  --npm run geo-->     terrain, streets, sites, buildings, quarters, plants
data/landmarks, texts, pictures, views                           --npm run facts-->   landmarks.json, views.json, credits.json
data/given.json, data/given/*.glb                                --npm run given-->   given.bin, and the heights of those houses in buildings.bin
data/pictures, collected surfaces, letters                       --npm run assets-->  textures, photos, fonts
```

- `geo` also runs `given` and `facts`. `given` only changes heights in `buildings.bin`: to take a model out again, `geo` has to make that file anew. It needs four collected files (see the readme), the others work on what is there.
- `data/assets.json` and `data/outlines.json` are written by the scripts. Do not edit them.
- Every form is described with zod in `ui/src/data/schemas.ts`. `npm run check:data` checks forms, ids, sources and places.
- Every correction carries a reason and a source, in the file itself.

## Landmarks

- `data/landmarks.json` holds the facts, the exact ground (`position.site`), both confidence levels and `uncertain`, each with sources. English only.
- `data/texts/{ar,fr,en}.json` hold what visitors read. `history` and `uncertain` have the same number of entries, in the same order, as the
  database: marks on the model and years point to them by number. Tests check this.
- `model` says what stands there. The words are explained at the top of the database. `dedicated-plain` means real outline and quiet walls, because the
  look is unknown.
- The view from above is worked out from the first view of the model. `above` in the database overrides it.

## Measuring

- Esri's aerial view and most photographs are reference only. Positions and sizes may be read off them and written down with their source;
  the pictures themselves never get into the page.
- Things high above the ground lean in the aerial view, differently from place to place. Measure the foot, not the roof.
- `npm run photos` works out the camera of a photograph from known points and measures with it. `/dev/compare?photo=<id>` lays it over the model.
