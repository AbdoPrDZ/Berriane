# Plan: Berriane

Design: [`../blueprints/BERRIANE.md`](../blueprints/BERRIANE.md). Facts about the town: [`../blueprints/BERRIANE.research.md`](../blueprints/BERRIANE.research.md)
and [`data/landmarks.json`](../../data/landmarks.json).
Progress: [`../plans.progress/BERRIANE.progress.md`](../plans.progress/BERRIANE.progress.md).

## Ground rules

- Follow [`AGENTS.md`](../../AGENTS.md). The rules that matter most here: Berriane only, two confidence levels for every landmark, nothing
  marked "Reference only" in the application, no invented arch, dome or minaret, commit only when the owner asks.
- Paths are relative to the repository root. Every path below is new, except `AGENTS.md`, `data/landmarks.json` and `assets/download/`.
- Each phase leaves the application working: it builds, the tests pass, and a visitor can reach nothing half-finished. Developer pages
  exist only under `npm run dev`.
- **Data before code.** A wrong wall, height or street is corrected in `data/`, with its reason, never in the code of a shape.
- **Reference pictures are measured, not traced.** A length, a direction or the place of a junction may be read from them and is written
  down with its source. No outline is drawn over them.
- **Today's town is modelled from pictures of today.** Old pictures serve only for what has not changed: the hill and the old minaret.
- Everything that is made by a rule gives the same result each time.
- "Pr's Land" is the owner's other project. Code taken over from it is listed in the notes of the phase. Its private folders are never opened.
- A phase may be split into several sessions. The progress file says where to continue.

## Versions

The same as in Pr's Land, plus four packages that it does not name itself. Checked on 2026-12-24: they resolve together without a conflict.
The real installation is task 1.2. Pinned exactly in `package.json`.

| Package | Version | Note |
|---|---|---|
| `three`, `@types/three` | 0.187.0 | The version the page was built and measured with |
| `react`, `react-dom` | 19.3.1 | React Three Fiber 9 needs React below 19.4 |
| `@react-three/fiber` | 9.8.2 | |
| `@react-three/drei`, `@react-three/postprocessing`, `postprocessing` | - | Planned at first. Removed in phases 14 and 16, because nothing used them |
| `zustand` / `zod` | 5.1.1 / 4.6.7 | Small shared state / checking of data files |
| `vite` | 8.4.5 | |
| `typescript` | 6.0.3 | **Not 7**: the ESLint tools support versions below 6.1 |
| `eslint` / `prettier` | 9.39.5 / 3.10.3 | |
| `vitest` / `@playwright/test` / `axe-core` | 5.1.2 / 1.66.1 / 4.14.1 | Tests |
| `@types/node` / `@types/react` / `@types/react-dom` | 26.6.12 / 19.3.4 / 19.3.0 | Types only |
| `sharp` | 0.35.6 | Pictures, and reading the height model. Tested on the real file |
| **`@vitejs/plugin-react`** | 6.4.0 | Approved 2026-12-24. The usual companion of React in Vite |
| **`typescript-eslint`**, **`eslint-plugin-react-hooks`** | 8.77.0 / 7.1.1 | Approved 2026-12-24. Pr's Land has both through the lint package of Next.js |
| **`clipper2-ts`** | 3.0.1 | Approved 2026-12-24. Cuts and shrinks shapes on the map. Used by scripts only, never sent to the visitor. Tested on two shapes |
| Node.js | 22.18 or newer | Runs the TypeScript files in `scripts/` without another tool |

There is no physics engine and no style framework. Walking needs only walls and heights, and the interface is small.

## Naming

| Thing | Name |
|---|---|
| Calculations without React and Three.js, used by scripts, application and tests | `ui/src/core/` |
| The rest of the application | The folders of the [blueprint](../blueprints/BERRIANE.md#parts-of-the-application) |
| A landmark | `ui/src/world/landmarks/<id>.ts`, or a folder with this name. The id is the one in the database |
| Hand-written data | `data/landmarks.json`, `data/corrections.json`, `data/open-land.json`, `data/photos.json`, `data/assets.json`, `data/texts/<language>.json` |
| List of the content of all reference-only files | `data/reference-only.json`, made by `check:sources -- --update` |
| Made data, kept in Git so a clean copy runs without the downloads | `ui/public/assets/`, the files of the [blueprint](../blueprints/BERRIANE.md#from-the-sources-to-the-application) |
| Commands | `npm run dev`, `build`, `preview`, `typecheck`, `lint`, `format:check`, `test`, `test:e2e`, `test:firefox`, `geo`, `facts`, `assets`, `photos`, `check:data`, `check:sources`, `measure` |
| Developer pages | `/dev/map`, `/dev/compare`, `/dev/landmark?id=<id>` |
| Quality levels | `base`, `high` |
| Light presets | `golden`, `midday`, `sunset`, `blue` |

## Limits

The numbers behind the success criteria. They may move when a phase shows that they are wrong, with a row in the log.

| What | Limit |
|---|---|
| A photograph is good enough to measure with | Its known points lie within 1.5 % of the picture width, on average |
| Skyline of the model over a present-day photograph | 2 % of the picture width on average, on the part that shows the ksar |
| Outline of the old minaret over a photograph | 3 % of its visible height |
| Streets against the official plan | 10 m. The plan fits the map with 0.5 m in the middle, and up to 7 m in the far south |
| A located landmark | Stands inside its outline or its measured rectangle |
| Ordinary houses | None on a street, on open land, or on another house. Every one can be reached from a street |
| A block of houses in the ksar | At most 7,000 m² |
| Free width of a street in the ksar | At least 1.2 m |
| Speed, draw calls, triangles, download | [Quality levels](../blueprints/BERRIANE.md#quality-levels) of the blueprint |

How the base level spends its budget at first:

| Part | Draw calls | Triangles |
|---|---|---|
| Ground, streets, far hills | 20 | 90,000 |
| Houses of the ksar | 30 | 250,000 |
| Houses outside | 30 | 150,000 |
| Palms and garden walls | 20 | 180,000 |
| Landmarks | 40 | 120,000 |
| Sky, signs, finishing | 10 | 10,000 |
| **Together** | **150** | **800,000** |

---

# Part 1: The ground and the measuring tools

## Phase 1: Project setup

Needs: the owner's approval of the four packages.

Files: `.gitignore`, `package.json`, `ui/vite.config.ts`, `tsconfig.json`, `eslint.config.mjs`, `.prettierrc.json`, `vitest.config.ts`, `playwright.config.ts`, `ui/index.html`, `ui/src/main.tsx`, `ui/src/App.tsx`, `ui/src/ui/`, `ui/src/world/World.tsx`, `ui/src/data/schemas.ts`, `data/assets.json`, `data/reference-only.json`, `scripts/check-sources.ts`, `scripts/measure.ts`, `scripts/lib/browser.ts`, `scripts/lib/listen.ts`, `scripts/lib/sources.ts`, `.gitattributes`, `README.md`.

- 1.1 Write `.gitignore` before anything else: `assets/download/`, `node_modules/`, builds, test output, environment files. Then run `git init`, without a commit.
- 1.2 Install the pinned versions, and prove the set with a build.
- 1.3 Set up strict TypeScript, formatting and linting. A lint rule keeps React and Three.js out of `ui/src/core/`.
- 1.4 Show an empty 3D scene, with a loading state, and a clear message where the browser has no WebGL 2.
- 1.5 Write `check:sources`. It fails when a download whose line in the index does not say "May ship" is in `ui/public/` or in the build, compared by content, and when a file in `ui/public/assets/` has no record with source and licence in `data/assets.json`, or when the record says it was made from such a download. It compares with the list in `data/reference-only.json`, so it also works in a copy without the downloads.
- 1.6 Write `measure`. It opens the build in a real browser and records the time of the graphics card, draw calls, triangles and download. The idea and the browser part come from Pr's Land.

Tests: a first unit test passes; the page opens without an error in the console; `check:sources` finds a reference picture that was put into `ui/public/` on purpose; `check:sources` finds a file without a record; both checks work without `assets/download/`.

Done when: every command of the naming table that exists so far passes on a clean copy, and `measure` prints the numbers of the empty scene.

## Phase 2: Coordinates, ground and streets

Needs: 1.

Files: `ui/src/core/place.ts`, `ui/src/core/ground.ts`, `ui/src/core/streets.ts`, `scripts/geo.ts`, `scripts/geo/terrain.ts`, `scripts/geo/streets.ts`, `scripts/check-data.ts`, `ui/src/data/schemas.ts`, `data/corrections.json`, `ui/src/dev/map/`, `ui/public/assets/terrain.bin`, `ui/public/assets/streets.json`.

- 2.1 Convert degrees to metres and back in one place, with the origin of the blueprint.
- 2.2 Write the schemas of all data files, and `check:data`: every file fits its schema, ids are unique, sources exist, places lie inside the study area. Missing reference pictures are an error where `assets/download/` exists, and only a note where it does not.
- 2.3 Read the height model, and estimate the bare ground: roofs and treetops are taken away in the town and the groves, open land stays as it is. Fine near the ksar, coarse up to the horizon.
- 2.4 Take the streets from the map: kind, centre line, width from the gaps between outlines, and a usual width per kind where there is no gap to measure.
- 2.5 Add the alleys that the map does not have. Five blocks of the ksar are 1 to 3 hectares large: two dense ones in the old north, one in the south with four clear alleys, one in the south-east with a sports pitch, and one in the south-west that is about half gardens. Two more, east of the middle, have about 6,000 to 6,400 m² and may hide dead ends. The junctions of the missing alleys are measured on the official plan and written to `data/corrections.json`, with the reason and the confidence `probable`.
- 2.6 Smooth the height along each street, and fit the ground to the streets.
- 2.7 Take the ring road and the wadi beds from the map and the free satellite picture. The new outline of the ksar follows the ring road and replaces `ksar_ring_traced_lonlat.json`, which was traced on the Esri view and is never published.
- 2.8 Build `/dev/map`: the town from above with streets, outlines, landmarks and their confidence, and the official plan beneath it.

Tests (`tests/unit/`): a place converted there and back is the same within 1 cm; the ground has no jump along a street; the highest ground inside the ring road is higher than Barbora, Barbora higher than Sidi-Smahi, and Sidi-Smahi higher than the grove; the data checks find a double id, a missing source and a place outside the area; two runs of `geo` give the same files.

Done when: on `/dev/map` the streets lie on those of the official plan within the limit, no block of houses in the ksar is over the limit unless it is open land or one compound, and every landmark with a place is shown.

## Phase 3: The land, the sky and the first view

Needs: 2.

Files: `ui/src/world/terrain/`, `ui/src/world/materials/`, `ui/src/lighting/`, `ui/src/core/sun.ts`, `ui/src/camera/orbit.ts`, `ui/src/data/load.ts`, `ui/src/store/`, `scripts/assets.ts`, `scripts/lib/textures.ts`.

- 3.1 Collect free textures (CC0): stony soil, gravel, rock, sand, earth render, lime render, rubble stone, paving, wood, metal. Save them in `assets/download/` with their index lines. Pr's Land already has some.
- 3.2 Pack them into one small set for the browser, with their records in `data/assets.json`.
- 3.3 Draw the land in several levels of detail, with stony hills, reddish soil, sand in the wadis, and the rocky outcrops at the eastern edge of the ksar.
- 3.4 Place the sun as on 3 May over Berriane, and make the four presets: sun about 10 degrees high for golden hour, at its highest for midday, at the horizon for sunset, about 5 degrees below it for blue hour.
- 3.5 Draw the sky, the haze and the far hills. Make the surrounding light (HDR) for each preset from this sky, so surfaces are lit by the sky they stand under. One common setting for exposure and colour.
- 3.6 Add the orbit camera for mouse, touch and keyboard. It never goes under the ground.
- 3.7 Add the two quality levels, the short measurement at the start, and the resolution that adapts first.

Tests: the sun on 3 May stands within 0.5 degrees of a published table at three hours; the camera stays above the ground on a random flight; the page changes between the four presets without an error; the land keeps its share of the budget.

Done when: the hill, the valleys around it and the plateau are recognisable from above, in all four presets, and `measure` stays within the limits on the owner's computer.

## Phase 4: Photographs as measuring tools

Needs: 3.

Files: `data/photos.json`, `ui/src/core/camera-fit.ts`, `scripts/photos.ts`, `ui/src/dev/compare/`.

- 4.1 Choose the photographs: the panoramas of 2018, 1934 and 1885, the roof of the Barbora mosque, the view with both minarets, the OPVM panorama and close picture, the view from the Ben Zeaker cemetery, the view from the prayer terrace of Sheikh Ammi Amer, and the market square of 2011. The panoramas of 1934 and 1885 serve only for the hill and the old minaret.
- 4.2 Mark known points in each one: corners, minarets, hills, edges that exist in the data.
- 4.3 Work out the place, direction and lens of each camera, with the remaining error. A photograph that misses the limit is kept for looking only, and its record says so.
- 4.4 Build `/dev/compare`: the photograph over the model, with a slider. It reads the pictures from `assets/download/` and exists only in development.
- 4.5 Measure with the fitted photographs: widths of the old minaret at five heights, its height above the roof, height and width of the Kaf Hamouda minaret, heights of houses that can be recognised. Results go to `data/corrections.json` or the database, with the photograph as the source. A thing that served as a known point of a photograph is never measured with that photograph.
- 4.6 Look for the shrine of Sheikh Ammi Amer through its own view of the two minarets. Only if the place is certain within 30 m does it go into the database, as `probable`.

Tests: the calculation finds an invented camera again from invented points, also with small errors in them; one known point left out lies where the others say; `check:data` covers the photo records.

Done when: every chosen photograph has a result, fitted or "for looking only", and the widths of the old minaret have a value or a range with its source. Known points are scarce before the houses stand. If fewer than five photographs are within the limit, the work goes on, and task 5.8 fits them again with the corners of houses.

---

# Part 2: The ksar

## Phase 5: Footprint of the ksar

Needs: 2, 4.

Files: `scripts/geo/blocks.ts`, `scripts/geo/plots.ts`, `scripts/geo/heights.ts`, `ui/src/core/shapes.ts`, `data/open-land.json`, `ui/src/world/architecture/`, `ui/public/assets/buildings.bin`.

- 5.1 Shift the outlines to fit the streets, measured again and separately for the ksar and the town.
- 5.2 Record the open land of the ksar: cemeteries, gardens, squares, rock, school grounds. Each with its source and confidence.
- 5.3 Make blocks from the streets, their widths and the open land.
- 5.4 Keep the outlines that are one house, divide those that join several, and fill the gaps with plots along the streets, as the [blueprint](../blueprints/BERRIANE.md#houses) says. Keep the places of the landmarks free.
- 5.5 Give each plot a base height, one to three levels, a terrace and a parapet: measured where a photograph shows the house, otherwise by the rule.
- 5.6 Give each plot its evidence: `sure` for a real outline, `probable` for a plot that was divided or filled in.
- 5.7 Draw the ksar as simple volumes in tiles, made in the background so the page stays smooth.
- 5.8 Fit the photographs of phase 4 again with corners of real outlines as new known points, and measure again.
- 5.9 Compare with the official plan and the present-day photographs, and correct the differences in the data.

Tests: no plot lies on a street, on open land or on another plot; every plot touches a street or a passage; the usual plot has 60 to 90 m², and none is under 15 m²; at least 90 % of the ground for houses is covered; two runs give the same town.

Done when: the roofs of the front row and the slope at the eastern edge are within the limit over the panorama of 2018, which shows the southern half of the ksar. Its skyline is the quarter of Kaf Hamouda and is compared in phase 11. The panoramas of 1934 and 1885 are compared only for the hill and the place of the minaret.

## Phase 6: The old minaret and the Barbora mosque

Needs: 4, 5. **The look of the whole project is proved here, before it is repeated a thousand times.**

Files: `ui/src/world/landmarks/old-minaret.ts`, `ui/src/world/landmarks/barbora-mosque.ts`, `ui/src/world/landmarks/registry.ts`, `ui/src/world/materials/`, `ui/src/core/shade.ts`, `ui/src/lighting/`, `ui/src/dev/landmark/`.

- 6.1 Make the surface of rendered walls: hand-made unevenness, fine cracks, stains, a darker foot, stone showing through, and no pattern that repeats visibly.
- 6.2 Define what a landmark module gives: shape in up to three levels of detail, walls for walking, its marks for uncertain parts, its views. `/dev/landmark` shows one alone.
- 6.3 Model the old minaret from the measures of the database and phase 4: taper, soft edges, four horns with the dipping wall, one roundish opening per face with its loudspeaker, slits.
- 6.4 Model the Barbora mosque as it is today: ochre walls with a brown-red foot, green shutters and doors, canopy, turquoise roof terrace, eight-sided skylight, pale-blue dome.
- 6.5 Bring the houses and the four streets around it close to their final look, as a sample for phase 9. Try the light that is worked out in advance here, for golden hour and midday and this one block (see 9.4). If it does not convince, another way is chosen now, not in phase 9.
- 6.6 Compare with the photographs from far, from the middle and from close by, and correct.
- 6.7 Show the owner pictures from the three distances in golden light and at midday, and change what is wrong.

Tests: the minaret is 19.50 m high, and its widths are those of the data; the outline is the same in all levels of detail within 2 % of the width; every opening lies on its wall; the module keeps its share of the budget.

Done when: the outline of the minaret is within the limit over every fitted photograph that shows it, the light of the sample block convinces, and the owner agrees that it is their minaret. **The work stops here until the owner has answered.**

## Phase 7: The old landmarks

Needs: 6.

Files: `ui/src/world/landmarks/old-souk.ts`, `market-street.ts`, `el-feth-old.ts`, `lalla-sahla.ts`, `rampart-houses.ts`, `old-cemetery.ts`, `ben-zeaker-cemetery.ts`, `sidi-smahi-mosque.ts`, `sheikh-amer-shrine.ts`, all in `ui/src/world/landmarks/`.

- 7.1 Old souk and market street: the paved square with arcades on both long sides, the four arches and four windows in the west, the narrow street with coloured shutters. The eastern end is known from old pictures only, so it stays plain and marked until a present-day picture is found.
- 7.2 Old El Feth school: bare stone on the slope, the deep dark entrance, small white windows, buttresses, retaining wall. Its measured rectangle goes into the database first.
- 7.3 Lalla Sahla with its low wall and the shops around it.
- 7.4 Rampart houses on their boulders at the northern tip.
- 7.5 The old cemetery with its shrines, and the Ben Zeaker cemetery with its prayer terrace: plain stones, no names, no path over the graves.
- 7.6 Sidi-Smahi mosque from its real outline, plain, with the sign for uncertain parts.
- 7.7 The shrine of Sheikh Ammi Amer, if phase 4 found its place. Otherwise it stays in the search as "place not yet known".
- 7.8 For each one: check the state shown, the uncertain parts and the confidence in the database.

Tests (`tests/unit/landmarks.test.ts`): every landmark of the database with a place and an own model has its module, unless it belongs to a later phase, and nothing without a place is drawn; each stands on its outline or measured rectangle; no two mosques share a shape; every uncertain part in the database has a mark in the model or a sentence in the panel data.

Done when: each landmark with a photograph is recognised next to it on `/dev/landmark`, and the western end of the souk holds beside its pictures of 2011 and of OPVM.

## Phase 8: Streets, steps and walking

Needs: 5, 7.

Files: `ui/src/world/streets/`, `ui/src/core/walk.ts`, `ui/src/core/walls.ts`, `ui/src/camera/`, `ui/src/player/`, `ui/src/world/visitor/`.

- 8.1 Pave the streets: squared stone with a middle gutter in the market street, simpler paving and earth elsewhere, as the photographs show.
- 8.2 Put steps where an alley is too steep to walk, and mark them as an approximation.
- 8.3 Add covered passages where a photograph or a text shows one.
- 8.4 Add walking at eye height, with walls that cannot be crossed, for keyboard and mouse.
- 8.5 Add free flight, smooth changes between all three ways of moving, and a way back to the overview that always works.
- 8.6 Turn the view with the mouse after one click, without holding a button (decision 26).
- 8.7 Take over the character of Pr's Land with its speeds, jumps and effects, and let the walls and grounds of the town decide where it can go (decision 27).

Tests: a visitor played by the computer walks every street of the ksar from end to end without getting stuck or falling; nobody passes a wall at full speed; every street has its free width; graves cannot be walked on; Escape leads back to the overview from everywhere; nobody jumps over a wall or into a cemetery at any speed; the view turns to the side of the hand.

Done when: somebody can walk from the souk to the Barbora mosque, to the old El Feth school and out to the old cemetery on the real streets.

## Phase 9: Houses of the ksar and the light between them

Needs: 6, 8.

Files: `ui/src/world/architecture/ksar/`, `ui/src/data/worker.ts`, `ui/src/core/shade.ts` and `ui/src/lighting/` (from phase 6).

- 9.1 Write the rules of a ksar house as a calculation that can be tested: levels, door, openings, parapet, terrace, opening to the sky, spouts, colour, weathering. The rules and their sources are in the [blueprint](../blueprints/BERRIANE.md#houses).
- 9.2 Keep to the look of decision 20: earth render, doors and shutters as in the photographs, no bare block, cables or air conditioners.
- 9.3 Make the shapes in the background, tile by tile, in three levels of detail.
- 9.4 Work out the light in advance for the whole ksar, in the background while the town loads: one picture that says up to which height a place is in the shade, and one for how much sky it sees. This covers ground, walls, roofs and palms at once. Covered passages, arches and porches get their own shade.
- 9.5 Use these pictures in every surface, and add one small live shadow near the visitor.
- 9.6 Walk through the ksar and correct what looks repeated, empty or wrong.

Tests: no two houses side by side are the same; doors open to a street and never into a wall; openings are never cut by a neighbour; the shade agrees with an exact calculation at 95 of 100 random points; two runs give the same houses; the ksar keeps its share of the budget at its busiest place.

Done when: the view from the old souk, one alley and the panorama of 2018 hold beside their photographs, and `measure` is within the limits of both levels where the computer allows it.

---

# Part 3: The oasis and the wider town

## Phase 10: Palm grove and wadis

Needs: 9.

Files: `scripts/geo/grove.ts`, `ui/src/world/vegetation/`, `ui/public/assets/plants.bin`.

- 10.1 Take the band of the groves and its density from the free satellite picture, and check it by eye against the aerial view.
- 10.2 Make about six date palms of our own with different heights and crowns, simpler ones for the middle distance, and flat pictures for far away.
- 10.3 Plant them: in rows where rows are visible, free elsewhere, never on a street, a house or a wadi bed.
- 10.4 Add garden plots, earth walls, wells with two pillars, dividing channels, basins and weirs. Their single places are marked as approximations.
- 10.5 Shape the dry wadi beds with sand, stones and low walls, and name them only where the name is sure enough.

Tests: no palm stands where none may stand; the number per hectare follows the picture; two runs give the same grove; the grove keeps its share of the budget seen from above and from inside.

Done when: the edge between grove and ksar lies within the limit of the skyline over the panorama of 2018, and the grove looks natural from the opening height and from a garden path.

## Phase 11: The quarters and the rest of the town

Needs: 9.

Files: `ui/src/world/architecture/town/`, `ui/src/world/architecture/Quarters.tsx`, `ui/src/world/streets/road.ts`, `ui/src/world/landmarks/daira.ts`, `ui/src/core/horizon.ts`, `scripts/geo/quarters.ts`, `data/quarters.json`.

- 11.1 Clean the outlines outside the ksar: shift, double ones, those on a street. Everything left out is listed with its reason.
- 11.2 Set the zones: street fronts about 1 km around the ksar and 150 m around every landmark further out, simple houses in the rest. The zone is part of the data of each house, so it can be raised later.
- 11.3 Write the rules for the modern quarters from the videos of the main roads: two to four floors, ochre, pink and brown render, shutters and doors in blue and green, shops on the main roads. Bare block and brick may appear here.
- 11.4 Draw the simple houses in few pieces, each with its own height and colour.
- 11.5 Draw the main road, the asphalt streets and the open ground.
- 11.6 Show the mosques without a name as plain buildings on their real outlines.
- 11.7 Load the town in parts, nearest first.

Tests: each of the 9,464 outlines is either drawn or in the list with a reason; no house stands on a street; the zone of a house can be changed in the data and changes its detail; the whole town keeps its share of the budget from above.

Done when: the main road is recognised beside the picture of 2016, and the overview shows the whole town within the limits.

## Phase 12: The landmarks of the wider town

Needs: 7, 11.

Files: `taqeblit-mosque.ts`, `kaf-hamouda-mosque.ts`, `boukhari-mosque.ts`, `sheikh-amer-central-mosque.ts`, `el-feth-new.ts`, `mouloud-kacem-school.ts`, `emir-abdelkader-school.ts`, `town-hall.ts`, `wedding-hall.ts` and their parts (`kaf-hamouda-minaret.ts`, `kaf-hamouda-porch.ts`, `taqeblit-porch.ts`, `taqeblit-paints.ts`, `el-feth-arcade.ts`, `ben-zeaker-basin.ts`), all in `ui/src/world/landmarks/`. Shared parts in `ui/src/world/shapes/`: `mass.ts`, `rooms.ts`, `panes.ts`, `climber.ts`. `terraces` in `data/corrections.json`.

- 12.1 Write the measured rectangles of the buildings without a good outline into the database.
- 12.2 Kaf Hamouda mosque: slim, sharp-edged minaret with many small openings, porch with twisted columns, long front, court with arcades.
- 12.3 Taqeblit mosque: long wall, about 9.5 m high on the street, white double-arch porch, green tiles, no minaret.
- 12.4 El Boukhari mosque: gate with its sign, lattice parapet, climbing plants. No wide arch: its place is not known.
- 12.5 New El Feth school: long arcade of round arches, open gallery above, pale yellow.
- 12.6 Mouloud Kacem school: four wings around its court, arched niches, trees.
- 12.7 Sheikh Amer Central mosque, Emir Abdelkader school and town hall: real outline and size, plain, with the sign for uncertain parts.
- 12.8 Sheikh Amer East and West: a model only if the owner or a source confirms the place. Otherwise both stay in the search as "place not yet known".
- 12.9 Set the streets, walls and squares directly around each one.

Tests: the landmark tests of phase 7, now for the whole database; the two minarets differ in outline by more than the limit for the old one.

Done when: every landmark of the database with a place has its model or its sign, and those with photographs are recognised beside them.

---

# Part 4: The explorer

## Phase 13: Landmarks, search, map and languages

Needs: 8, 12. 13.1 to 13.3 may start after phase 7.

Files: `ui/src/ui/`, `ui/src/world/signs/`, `data/texts/en.json`, `data/texts/fr.json`, `data/texts/ar.json`, `scripts/geo/landmarks.ts`, `ui/public/assets/landmarks.json`, `ui/public/assets/credits.json`.

- 13.1 Write the texts of the interface and the landmarks in Arabic, French and English. Short, neutral, each fact with its source, no labels for communities. Free fonts that carry Arabic well are saved with their licence.
- 13.2 Make `landmarks.json` for the browser from the database, without the paths of reference pictures. Photographs appear only where the licence allows it.
- 13.3 Add the landmark panel: names, text, history, both confidence levels, uncertain parts, sources.
- 13.4 Make landmarks selectable by click, touch and keyboard, with a smooth flight to each one.
- 13.5 Add the search with every spelling of the database. Landmarks without a place are listed as "place not yet known".
- 13.6 Add the small map: plan, landmarks, position, direction, north.
- 13.7 Add the signs with a text for the great north gate and for the other lost gates and towers whose place is known, and for Dar al-Hajar.
- 13.8 Add the evidence view that colours the whole town, and the page "About" that says what is not known.
- 13.9 Add settings (language, light, quality, less movement) and the credits page, made from the records.
- 13.10 Let the owner read the Arabic texts, and correct them.

Tests: every landmark has all three names and texts; the search finds "Barbora", "بربورة" and "Berboura"; the page has no error of the accessibility checker in the three languages; Arabic runs from right to left; everything can be reached with the keyboard; no path or name of a reference picture is in the published files; every file that needs a credit has one.

Done when: a visitor can find, reach and read every landmark in each language without a mouse.

## Phase 14: Opening flight, light and finish

Needs: 10, 13.

Files: `ui/src/camera/opening.ts`, `ui/public/assets/views.json`, `ui/src/lighting/`, `ui/src/world/finish/`, `ui/src/data/load.ts`.

- 14.1 Set the camera views: one for each landmark, and the views that show the town best.
- 14.2 Make the opening flight: plateau, palm band, ksar, old minaret in golden light. Any key skips it, and with less movement there is a still view.
- 14.3 Finish the four presets on the whole town, with all new things in the light that is worked out in advance.
- 14.4 Finish both quality levels as in the blueprint. Only `high` has real shadows near the camera, shade in corners from the screen, soft glow, finer edges and full palm crowns.
- 14.5 Order the loading: first picture within 15 MB, the rest during the flight. Files are kept in the browser for the next visit.

Tests: the flight never passes through a wall or the ground, on every preset; it can be skipped at any moment; the first picture needs no more than 15 MB; changing the preset or the level leaves nothing behind in memory after ten rounds.

Done when: the opening flight runs on the owner's computer within the limits of the base level.

## Phase 15: Quality control

Needs: 14.

Files: `tests/e2e/`, `scripts/measure.ts`, `ui/src/dev/compare/`, whatever needs correction.

- 15.1 Lay all fitted photographs over the finished town, and correct what misses its limit.
- 15.2 Lay the official plan over the finished ksar once more.
- 15.3 Measure the fixed route on the base level: overview, grove, souk, busiest alley, main road. If a limit does not hold, the rest of the town gets simpler first, never a landmark.
- 15.4 Read every landmark against its database entry: state, uncertain parts, confidence, sources.
- 15.5 Check the published files: nothing for reference only, no face, no number plate, no missing file, no dead control.
- 15.6 Let the owner, and if possible somebody else from Berriane, explore the town without help, and record what they recognise and what is wrong.
- 15.7 Correct what they found, or write it down for a later version.

Tests: all tests and checks, on the build, in Chromium, Firefox and at the size of a phone.

Done when: every success criterion of the blueprint is checked, and its result is in the progress file.

## Phase 16: Docs and context

Needs: 15.

Files: `README.md`, `AGENTS.md`, `.agents/context/`, `.agents/blueprints/BERRIANE.md`, `.agents/blueprints/BERRIANE.research.md`.

- 16.1 Write the readme: what it is, how to run it, how the data gets into the browser, where to download the sources again for `npm run geo`, credits and licences.
- 16.2 Write the project context with the `project-context` skill, and link it in `AGENTS.md`.
- 16.3 Bring blueprint and research in line with what was built.
- 16.4 Write the list for the next version: landmarks without a place, buildings without a photograph, quarters worth more detail, an interior.

Tests: somebody new can start the project with the readme alone; all links in the documents work.

Done when: the documents describe what exists, and the owner has the list for the next version.

---

## Every phase

- `npm run typecheck`, `lint`, `format:check`, `test`, `build`, `check:data` (from phase 2) and `check:sources` pass. `test:e2e` passes when the page changed.
- From phase 3 on, `npm run measure` runs at the end, with nothing else running beside it, and its numbers go into the notes.
- Houses, palms and landmarks of every phase are added to the zones in `ui/src/lighting/zones.ts`, so nothing new stands without its shade.
- From phase 5 on, the panorama of 2018 is compared with the model, and the picture is looked at. It shows the southern half of the ksar and, behind it, Kaf Hamouda. The views with the old minaret (`from-the-grove`, `opvm-panorama`, `from-ben-zeaker`) are compared by eye.
- Every new download has its line in `assets/download/INDEX.md`, and every published file its record in `data/assets.json`.
- No confidence level went up without a new source.
- No personal data, email address or machine path is in the code, the data or the documents.

## Out of scope

Besides the [list in the blueprint](../blueprints/BERRIANE.md#out-of-scope):

- Publishing, a domain and hosting. The build is ready for any web server that serves files, and the owner decides when and where.
- The licence of the code. The owner chooses it before publishing. The town data that comes from OpenStreetMap and Microsoft stays under the ODbL in any case.
- Correcting or adding streets and houses in OpenStreetMap. If somebody does it, `npm run geo` uses the better map.
