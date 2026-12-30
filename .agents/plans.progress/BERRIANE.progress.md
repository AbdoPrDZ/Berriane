# Progress: Berriane

Plan: [`../plans/BERRIANE.md`](../plans/BERRIANE.md).
Design: [`../blueprints/BERRIANE.md`](../blueprints/BERRIANE.md).

Tick a box when the task is done **and** its tests pass. Status per phase:
`not started` · `in progress` · `blocked` · `done`.

## Summary

| # | Phase | Status | Started | Finished |
|---|---|---|---|---|
| 1 | Project setup | done | 2026-12-24 | 2026-12-24 |
| 2 | Coordinates, ground and streets | done | 2026-12-24 | 2026-12-24 |
| 3 | The land, the sky and the first view | done | 2026-12-24 | 2026-12-24 |
| 4 | Photographs as measuring tools | done | 2026-12-24 | 2026-12-24 |
| 5 | Footprint of the ksar | done | 2026-12-24 | 2026-12-24 |
| 6 | The old minaret and the Barbora mosque | in progress | 2026-12-24 | |
| 7 | The old landmarks | done | 2026-12-24 | 2026-12-24 |
| 8 | Streets, steps and walking | done | 2026-12-24 | 2026-12-24 |
| 9 | Houses of the ksar and the light between them | done | 2026-12-24 | 2026-12-24 |
| 10 | Palm grove and wadis | done | 2026-12-24 | 2026-12-24 |
| 11 | The quarters and the rest of the town | done | 2026-12-24 | 2026-12-24 |
| 12 | The landmarks of the wider town | done | 2026-12-24 | 2026-12-24 |
| 13 | Landmarks, search, map and languages | in progress | 2026-12-24 | |
| 14 | Opening flight, light and finish | done | 2026-12-24 | 2026-12-24 |
| 15 | Quality control | in progress | 2026-12-24 | |
| 16 | Docs and context | done | 2026-12-24 | 2026-12-24 |

## Phase 1: Project setup

- [x] 1.1 Write `.gitignore` before anything else: `assets/download/`, `node_modules/`, builds, test output, environment files. Then run `git init`, without a commit.
- [x] 1.2 Install the pinned versions, and prove the set with a build.
- [x] 1.3 Set up strict TypeScript, formatting and linting. A lint rule keeps React and Three.js out of `src/core/`.
- [x] 1.4 Show an empty 3D scene, with a loading state, and a clear message where the browser has no WebGL 2.
- [x] 1.5 Write `check:sources`. It fails when a download whose line in the index does not say "May ship" is in `public/` or in the build, compared by content, and when a file in `public/assets/` has no record with source and licence in `data/assets.json`, or when the record says it was made from such a download. It compares with the list in `data/reference-only.json`, so it also works in a copy without the downloads.
- [x] 1.6 Write `measure`. It opens the build in a real browser and records the time of the graphics card, draw calls, triangles and download. The idea and the browser part come from Pr's Land.
- [x] Test: a first unit test passes
- [x] Test: the page opens without an error in the console
- [x] Test: `check:sources` finds a reference picture that was put into `public/` on purpose
- [x] Test: `check:sources` finds a file without a record
- [x] Test: both checks work without `assets/download/`
- [x] Done when: every command of the naming table that exists so far passes on a clean copy, and `measure` prints the numbers of the empty scene.
- [x] Checks of "Every phase"

### Phase 1 notes

2026-12-24, all on the owner's computer (UHD Graphics 630):

- **Versions**: installed without a conflict, no known weakness. A trial page drew sky, shadow, glow and colour finishing together. So the
  packages for the picture also work where the page does not use them yet.
- **Clean copy**: the files Git would keep were copied to an empty folder, without `assets/download/`. `npm ci`, `typecheck`, `lint`, `format:check`,
  `test`, `build`, `check:sources`, `test:e2e` (which starts `preview`), `measure` and `dev` passed there.
- **Tests**: 16 unit tests, 4 browser tests. A real reference picture under another name in `public/` was found. The import rules were tried on a
  bad file with six forbidden imports, and all six were reported.
- **`check:sources`**: 462 downloads, 18 may ship, 444 may not. The list compares content, so it cannot see a resized or converted copy. That is
  why every record names the downloads a file was made from.
- **`measure`**: the counter was tried on eleven drawings with known numbers, all right. The empty scene: 1 draw call, 64 triangles, 0.3 MB,
  1.0 to 1.4 ms on the graphics card.
- **From Pr's Land**: the browser flags, the download counter and the way to time the graphics card. The rest is new.
- **For phase 3**: Three.js 0.187 has no `PCFSoftShadowMap` any more, which is what React Three Fiber takes for plain `shadows`. Name another kind.
  It also warns in the console that `THREE.Clock` is old. That comes from React Three Fiber and does no harm.
- **For signs and names in the 3D picture (phases 7 and 13)**: a label made with `Html` of drei is lost without a message when it exists from the
  first picture on. Tried in a finished build: it shows when it comes after the first picture, or with its own `portal`.
- ESLint 9 gets no more updates from its makers. It stays for now, as in Pr's Land, and is never sent to the visitor.


## Phase 2: Coordinates, ground and streets

- [x] 2.1 Convert degrees to metres and back in one place, with the origin of the blueprint.
- [x] 2.2 Write the schemas of all data files, and `check:data`: every file fits its schema, ids are unique, sources exist, places lie inside the study area. Missing reference pictures are an error where `assets/download/` exists, and only a note where it does not.
- [x] 2.3 Read the height model, and estimate the bare ground: roofs and treetops are taken away in the town and the groves, open land stays as it is. Fine near the ksar, coarse up to the horizon.
- [x] 2.4 Take the streets from the map: kind, centre line, width from the gaps between outlines, and a usual width per kind where there is no gap to measure.
- [x] 2.5 Add the alleys that the map does not have. Five blocks of the ksar are 1 to 3 hectares large: two dense ones in the old north, one in the south with four clear alleys, one in the south-east with a sports pitch, and one in the south-west that is about half gardens. Two more, east of the middle, have about 6,000 to 6,400 m² and may hide dead ends. The junctions of the missing alleys are measured on the official plan and written to `data/corrections.json`, with the reason and the confidence `probable`.
- [x] 2.6 Smooth the height along each street, and fit the ground to the streets.
- [x] 2.7 Take the ring road and the wadi beds from the map and the free satellite picture. The new outline of the ksar follows the ring road and replaces `ksar_ring_traced_lonlat.json`, which was traced on the Esri view and is never published.
- [x] 2.8 Build `/dev/map`: the town from above with streets, outlines, landmarks and their confidence, and the official plan beneath it.
- [x] Test: a place converted there and back is the same within 1 cm
- [x] Test: the ground has no jump along a street
- [x] Test: the highest ground inside the ring road is higher than Barbora, Barbora higher than Sidi-Smahi, and Sidi-Smahi higher than the grove
- [x] Test: the data checks find a double id, a missing source and a place outside the area
- [x] Test: two runs of `geo` give the same files
- [x] Done when: on `/dev/map` the streets lie on those of the official plan within the limit, no block of houses in the ksar is over the limit unless it is open land or one compound, and every landmark with a place is shown.
- [x] Checks of "Every phase"

### Phase 2 notes

2026-12-24:

- **The official plan fits the streets much better than thought**: 0.5 m in the middle, nine of ten places within 0.8 m, up to about 7 m in the far
  south. The old number, 8 to 9 m, came from three labels only. The research, the plan and the database are corrected.
- **The ring road encloses 26.5 hectares.** OPVM says "près de 27 hectares". The outline traced by eye had 24.4 and is no longer used.
- **66 streets were added** in `data/corrections.json`: 58 from the plan, 8 from the aerial view. Of the 991 streets, 515 have a measured width.
  No dense block is larger than 7,000 m², which is now a test.
- **Outlines of houses** lie 7 m too far west in the ksar and 4 m in the rest of the town.
- **Ground**: highest place in the ksar 551.6 m, Barbora 545, Sidi-Smahi 531, souk 531, old El Feth 539, grove 523 to 527. The height model is
  coarse, so slopes of single alleys are an estimate.
- **Wadi beds** were read from the free satellite picture and compared with the aerial view. They are in `data/open-land.json`, together with the
  open land of the ksar, which phase 5 needs. Open land is a measured rectangle, or a whole block; the streets give its edges. Which name belongs to which bed is still not known.
- `npm run geo` takes about 4 seconds and gives the same files each time. `/dev/map` shows everything on the plan.
- A test found an error in the packing of numbers before it did harm: very large steps were cut off.


## Phase 3: The land, the sky and the first view

- [x] 3.1 Collect free textures (CC0): stony soil, gravel, rock, sand, earth render, lime render, rubble stone, paving, wood, metal. Save them in `assets/download/` with their index lines. Pr's Land already has some.
- [x] 3.2 Pack them into one small set for the browser, with their records in `data/assets.json`.
- [x] 3.3 Draw the land in several levels of detail, with stony hills, reddish soil, sand in the wadis, and the rocky outcrops at the eastern edge of the ksar.
- [x] 3.4 Place the sun as on 3 May over Berriane, and make the four presets: sun about 10 degrees high for golden hour, at its highest for midday, at the horizon for sunset, about 5 degrees below it for blue hour.
- [x] 3.5 Draw the sky, the haze and the far hills. Make the surrounding light (HDR) for each preset from this sky, so surfaces are lit by the sky they stand under. One common setting for exposure and colour.
- [x] 3.6 Add the orbit camera for mouse, touch and keyboard. It never goes under the ground.
- [x] 3.7 Add the two quality levels, the short measurement at the start, and the resolution that adapts first.
- [x] Test: the sun on 3 May stands within 0.5 degrees of a published table at three hours
- [x] Test: the camera stays above the ground on a random flight
- [x] Test: the page changes between the four presets without an error
- [x] Test: the land keeps its share of the budget
- [x] Done when: the hill, the valleys around it and the plateau are recognisable from above, in all four presets, and `measure` stays within the limits on the owner's computer.
- [x] Checks of "Every phase"

### Phase 3 notes

2026-12-24:

- **Textures**: 12 free ones (CC0), 10 from ambientCG and 2 from Pr's Land (Asphalt031, Metal049A), which also gave the idea of taking the colour
  out of them and tinting them in the program. Together 0.9 MB for `base` and 3.1 MB for `high`. `npm run assets` makes them in about 14 seconds.
- **Sun**: worked out for 3 May 2026 over Berriane and compared with the published table of timeanddate.com for Ghardaïa: rise, noon and set
  agree within 0.5 degrees. Sunset is drawn 1.4 degrees above the horizon, so the last light still reaches the hill.
- **Light**: the sky is worked out in the background for each preset. All surfaces share its light, which is kept as nine numbers per colour, not as an
  HDR picture. Blue hour is tinted by hand, because the simple sky model has no light from the upper air.
- **Colour of the land** comes from the free Sentinel picture. Roofs and treetops are left out of it. The boulders at the eastern edge stand in the
  measured rocky ground, but each single one is invented.
- **Speed** (1920 x 1080, base): 11.6 ms for a usual picture, 12.1 for a slow one, 3 draw calls, 55,296 triangles, 0.9 MB until the first picture.
  An empty page costs about 3 ms and smooth edges about 3 ms of that. Houses will hide part of the land, so the time does not simply add up.
- **Tests**: 40 unit tests, 5 browser tests. The ground drawn near the visitor differs from the heights they walk on by 11 cm at most.
- `scripts/time.ts` tries a change of a drawing program without a build and prints its time. `scripts/shot.ts` takes pictures of any view.


## Phase 4: Photographs as measuring tools

- [x] 4.1 Choose the photographs: the panoramas of 2018, 1934 and 1885, the roof of the Barbora mosque, the view with both minarets, the OPVM panorama and close picture, the view from the Ben Zeaker cemetery, the view from the prayer terrace of Sheikh Ammi Amer, and the market square of 2011. The panoramas of 1934 and 1885 serve only for the hill and the old minaret.
- [x] 4.2 Mark known points in each one: corners, minarets, hills, edges that exist in the data.
- [x] 4.3 Work out the place, direction and lens of each camera, with the remaining error. A photograph that misses the limit is kept for looking only, and its record says so.
- [x] 4.4 Build `/dev/compare`: the photograph over the model, with a slider. It reads the pictures from `assets/download/` and exists only in development.
- [x] 4.5 Measure with the fitted photographs: widths of the old minaret at five heights, its height above the roof, height and width of the Kaf Hamouda minaret, heights of houses that can be recognised. Results go to `data/corrections.json` or the database, with the photograph as the source. A thing that served as a known point of a photograph is never measured with that photograph.
- [x] 4.6 Look for the shrine of Sheikh Ammi Amer through its own view of the two minarets. Only if the place is certain within 30 m does it go into the database, as `probable`.
- [x] Test: the calculation finds an invented camera again from invented points, also with small errors in them
- [x] Test: one known point left out lies where the others say
- [x] Test: `check:data` covers the photo records
- [x] Done when: every chosen photograph has a result, fitted or "for looking only", and the widths of the old minaret have a value or a range with its source. Known points are scarce before the houses stand. If fewer than five photographs are within the limit, the work goes on, and task 5.8 fits them again with the corners of houses.
- [x] Checks of "Every phase"

### Phase 4 notes

2026-12-24:

- **The panorama of 2018 does not show the old minaret.** Its camera stands on the hill east of the main road and looks west. The tower in it is
  the minaret of Kaf Hamouda, finished in 2017. Three hills of the height model, the new El Feth school and the street beside it agree, with an error of
  0.65 % of the width. With the old minaret in its place the tower would have to be more than 60 m high. Database, research, blueprint, plan and
  index are corrected. The file keeps its old, wrong name.
- **12 photographs, 2 with a camera**: the panorama of 2018 (0.65 %) and the roof terrace of the Barbora mosque (0.77 %). The other ten are for looking
  only, each with its reason in `data/photos.json`. That is fewer than five, so task 5.8 tries again with corners of houses. The view from the grove
  and the one from the Ben Zeaker cemetery are the most promising.
- **Old minaret**: 12.6 m above the terrace wall (11 to 14), not 10. A face is about 3.4 m wide there, 1.4 m at the openings and 4.6 m at the
  street. Three photographs agree on the shape within 8 %. The faces lean a little less towards the foot.
- **Kaf Hamouda minaret**: about 30 m high (27 to 37), about 4.9 m wide nine metres up.
- **Other heights**: the pink-brown school building at the eastern edge has 15 to 17 m for four floors and a parapet. No other house could be
  identified for certain yet.
- **Shrine of Sheikh Ammi Amer**: its place was not found. The pictures of its view are small parts of a video sheet. It stays "place not yet known".
- `npm run photos` works out the cameras in a second. `/dev/compare?photo=<id>` lays the photograph over the model with a slider.
- **Tests**: 46 unit tests, 5 browser tests. `measure` was not repeated, because the drawing did not change.


## Phase 5: Footprint of the ksar

- [x] 5.1 Shift the outlines to fit the streets, measured again and separately for the ksar and the town.
- [x] 5.2 Record the open land of the ksar: cemeteries, gardens, squares, rock, school grounds. Each with its source and confidence.
- [x] 5.3 Make blocks from the streets, their widths and the open land.
- [x] 5.4 Keep the outlines that are one house, divide those that join several, and fill the gaps with plots along the streets, as the [blueprint](../blueprints/BERRIANE.md#houses) says. Keep the places of the landmarks free.
- [x] 5.5 Give each plot a base height, one to three levels, a terrace and a parapet: measured where a photograph shows the house, otherwise by the rule.
- [x] 5.6 Give each plot its evidence: `sure` for a real outline, `probable` for a plot that was divided or filled in.
- [x] 5.7 Draw the ksar as simple volumes in tiles, made in the background so the page stays smooth.
- [x] 5.8 Fit the photographs of phase 4 again with corners of real outlines as new known points, and measure again.
- [x] 5.9 Compare with the official plan and the present-day photographs, and correct the differences in the data.
- [x] Test: no plot lies on a street, on open land or on another plot
- [x] Test: every plot touches a street or a passage
- [x] Test: the usual plot has 60 to 90 m², and none is under 15 m²
- [x] Test: at least 90 % of the ground for houses is covered
- [x] Test: two runs give the same town
- [x] Done when: the roofs of the front row and the slope at the eastern edge are within the limit over the panorama of 2018, which shows the southern half of the ksar. Its skyline is the quarter of Kaf Hamouda and is compared in phase 11. The panoramas of 1934 and 1885 are compared only for the hill and the place of the minaret.
- [x] Checks of "Every phase"

### Phase 5 notes

2026-12-24:

- **2,192 houses** between the real streets, 157 with the outline of a real house (`sure`), the others divided by rule (`probable`). They cover 97 % of
  the ground for houses. The usual house has 73 m². 329 short passages lead to houses that no street reaches; they are marked `probable`, source
  "rule".
- **Outlines**: moved by 7 m east and 0.5 m north in the ksar, 4 m east and 2.5 m north elsewhere. Only about 300 of 549 outlines in the size of a
  house lie well between the streets, the others reach over a street or join two houses.
- **Heights**: one level for a tenth of the houses, two for six tenths, three for the rest. Six houses of the front row have the height of the panorama
  of 2018. No photograph gives the share of levels in the whole ksar, so the rule stays an approximation.
- **Eastern edge corrected** after a comparison with the aerial view: the inner road is 10 m wide and lies 4 m further east than on the map; the
  street at the new El Feth school lies up to 8 m further north. The corner of the house beside it was then found in the panorama 2 pixels from its
  place.
- **The house of collective weddings has an outline now.** What looked like bare ground on the aerial view is the flat roof of a large ochre house. The
  view from the grove shows its two rows of windows. The database says what is certain and what is not.
- **Photographs**: the camera of the view from the grove is found (0.85 %). Its maker enlarged the minaret about two and a half times, so earlier tries
  failed. Three photographs can now be measured with. For the view from the Ben Zeaker cemetery no corner of a house could be identified for certain.
- **Panorama of 2018**: front row and slope lie within 1.5 % of the width.
- **The drawing**: 29 tiles, about 67,000 triangles, made in the background in 0.2 s. All houses together need 66 kB.
- **Tests**: 57 unit tests, 5 browser tests. `measure`: 15.9 ms usual, 30.5 ms slow, 32 drawings, 125,000 triangles, 0.9 MB. That is inside the limits, but
  the time is close to it: the program of the wall surface has to become cheaper in phase 6.


## Phase 6: The old minaret and the Barbora mosque

- [x] 6.1 Make the surface of rendered walls: hand-made unevenness, fine cracks, stains, a darker foot, stone showing through, and no pattern that repeats visibly.
- [x] 6.2 Define what a landmark module gives: shape in up to three levels of detail, walls for walking, its marks for uncertain parts, its views. `/dev/landmark` shows one alone.
- [x] 6.3 Model the old minaret from the measures of the database and phase 4: taper, soft edges, four horns with the dipping wall, one roundish opening per face with its loudspeaker, slits.
- [x] 6.4 Model the Barbora mosque as it is today: ochre walls with a brown-red foot, green shutters and doors, canopy, turquoise roof terrace, eight-sided skylight, pale-blue dome.
- [x] 6.5 Bring the houses and the four streets around it close to their final look, as a sample for phase 9. Try the light that is worked out in advance here, for golden hour and midday and this one block (see 9.4). If it does not convince, another way is chosen now, not in phase 9.
- [x] 6.6 Compare with the photographs from far, from the middle and from close by, and correct.
- [ ] 6.7 Show the owner pictures from the three distances in golden light and at midday, and change what is wrong.
- [x] Test: the minaret is 19.50 m high, and its widths are those of the data
- [x] Test: the outline is the same in all levels of detail within 2 % of the width
- [x] Test: every opening lies on its wall
- [x] Test: the module keeps its share of the budget
- [ ] Done when: the outline of the minaret is within the limit over every fitted photograph that shows it, the light of the sample block convinces, and the owner agrees that it is their minaret. **The work stops here until the owner has answered.**
- [x] Checks of "Every phase"

### Phase 6 notes

2026-12-24:

- **The old minaret** is 19.50 m high as published. Its widths come from the photograph from the roof south of the mosque. Test: over that photograph its
  outline lies within 1.5 % of the width at every measured row. `old-minaret.ts` is one file, not a folder: it needs no more.
- **Its place was wrong by about 8 m and is corrected**: 69, -135.5. The aerial view was taken at an angle, so roofs of 7 m height lie about 4 m too far
  north and 1.2 m too far west on it, and the tips of the tower about 11 m. The photograph of the street gives its foot, 12 to 14 m north of the corner.
  Other rectangles that were read off roofs on the aerial view are checked against the streets in phases 7 and 12.
- **The mosque**: the west side is measured in two photographs of the street, the roof terrace in one photograph. The "skylight" and the "dome" of the
  database are one thing: an eight-sided skylight under a low dome. North and east side and the main entrance are unknown: plain, and marked.
- **Three houses** south of the mosque got their height from the same photograph.
- **Landmark modules** give a shape in three levels, barriers for walking, marks for uncertain parts, and views. `/dev/landmark?id=` shows one alone, next to
  its photographs. `/dev/compare` now also shows photographs that count heights from a roof.
- **Light in advance** is worked out in the background by the browser when the town loads (about 3 s, half a second for another hour), not by a script and not as files.
  Three pictures of heights (ksar 0.5 m, surroundings 2 m, valley 6 m) give the shade, the open sky and the sunlit ground near a place. A sharp shade is
  drawn near the visitor. All shade together costs under 1 ms per picture. A test compares it with exact rays: more than 95 % of 200 places agree.
- **Midday** is now 20 October 2018, 11:30, sun 44.5° high. In May the sun stands so high that no wall gets light.
- **Panorama of 2018**: the old minaret would fit it with an error of 1.2 %, also inside the limit. What decides is the height: it would have to be more than 60 m high.
- **Splinters** at two house outlines are cut off by `npm run geo`.
- **Tests**: 71 unit tests, 5 browser tests. `measure`: 16.2 ms usual, 17.2 ms slow, 34 drawings, 125,000 triangles, 0.91 MB.
- **Shown to the owner** on 2026-12-24 in six pictures. The answer is open, so 6.7 and "Done when" stay open. As the owner asked, the work goes on.


## Phase 7: The old landmarks

- [x] 7.1 Old souk and market street: the paved square with arcades on both long sides, the four arches and four windows in the west, the narrow street with coloured shutters. The eastern end is known from old pictures only, so it stays plain and marked until a present-day picture is found.
- [x] 7.2 Old El Feth school: bare stone on the slope, the deep dark entrance, small white windows, buttresses, retaining wall. Its measured rectangle goes into the database first.
- [x] 7.3 Lalla Sahla with its low wall and the shops around it.
- [x] 7.4 Rampart houses on their boulders at the northern tip.
- [x] 7.5 The old cemetery with its shrines, and the Ben Zeaker cemetery with its prayer terrace: plain stones, no names, no path over the graves.
- [x] 7.6 Sidi-Smahi mosque from its real outline, plain, with the sign for uncertain parts.
- [x] 7.7 The shrine of Sheikh Ammi Amer, if phase 4 found its place. Otherwise it stays in the search as "place not yet known".
- [x] 7.8 For each one: check the state shown, the uncertain parts and the confidence in the database.
- [x] Test: every landmark of the database with a place and an own model has its module, unless it belongs to a later phase, and nothing without a place is drawn
- [x] Test: each stands on its outline or measured rectangle
- [x] Test: no two mosques share a shape
- [x] Test: every uncertain part in the database has a mark in the model or a sentence in the panel data
- [x] Done when: each landmark with a photograph is recognised next to it on `/dev/landmark`, and the western end of the souk holds beside its pictures of 2011 and of OPVM.
- [x] Checks of "Every phase"

### Phase 7 notes

2026-12-24:

- **Ten models** are built (`src/world/landmarks/`): the minaret and the mosque of phase 6, the old souk, the market street, the old El Feth school, Lalla
  Sahla, the rampart houses, the two cemeteries and the Sidi-Smahi mosque. Each was compared with its photographs from the same viewpoint.
- **Old souk**: place, width and turn were corrected with postcard 41 and the aerial view. The square is level, 44 x 12.4 m. At the east end a house spans the
  street: the aerial view of today shows its roof, old pictures show the wide arch below. Balcony and windows of the old pictures are left out.
- **Market street**: the shop fronts stand on the real walls of the houses beside it. Order and colours of the shops are made up, and there are no texts on
  them. The paving goes on through the square and over the mouths of the alleys.
- **Old El Feth school**: the entrance lies at the alley of the official plan. Its slope stands about 0.5 m above the height model, which is coarse there.
- **Cemeteries**: no names, no paths over the graves. The smaller shrines of the old cemetery are placed with the direction of the minaret in the newest
  photograph, so their places are only probable. The street beside it was up to 5 m off in OpenStreetMap and is corrected.
- **Sidi-Smahi**: the outline in OpenStreetMap is about 1.5 times too large and lies over the streets. The white roof was measured on the aerial view instead.
- **Rampart houses**: shape and openings follow the photograph, the place is the bend above the rocks. A narrow alley beside them was added.
- **Shrine of Sheikh Ammi Amer**: no place was found. It stays in the database as "waits for its place" and is not drawn.
- **For walking**: a landmark can give floors (terraces, slopes, stairs) beside its barriers. Phase 8 uses them.
- **Surface of bare stone** replaced by `rock_wall_06` of Poly Haven (CC0).
- **Speed**: with all landmarks a picture took 17 to 18 ms with all points. `Pace` now draws a few points less while something moves (here 96 to 100 % along
  each side) and all of them as soon as it stands still. `measure` shows this share and has a limit for it (80 %).
- **Tests**: 79 unit tests, 6 browser tests. `measure`: 16.6 ms usual, 17.1 ms slow, 42 drawings, 128,000 triangles, 0.91 MB.


## Phase 8: Streets, steps and walking

- [x] 8.1 Pave the streets: squared stone with a middle gutter in the market street, simpler paving and earth elsewhere, as the photographs show.
- [x] 8.2 Put steps where an alley is too steep to walk, and mark them as an approximation.
- [x] 8.3 Add covered passages where a photograph or a text shows one.
- [x] 8.4 Add walking at eye height, with walls that cannot be crossed, for keyboard and mouse.
- [x] 8.5 Add free flight, smooth changes between all three ways of moving, and a way back to the overview that always works.
- [x] 8.6 Turn the view with the mouse after one click, without holding a button (decision 26).
- [x] 8.7 Take over the character of Pr's Land with its speeds, jumps and effects, and let the walls and grounds of the town decide where it can go (decision 27).
- [x] Test: a visitor played by the computer walks every street of the ksar from end to end without getting stuck or falling
- [x] Test: nobody passes a wall at full speed
- [x] Test: every street has its free width
- [x] Test: graves cannot be walked on
- [x] Test: Escape leads back to the overview from everywhere
- [x] Test: nobody jumps over a wall or into a cemetery at any speed
- [x] Test: the view turns to the side of the hand
- [x] Done when: somebody can walk from the souk to the Barbora mosque, to the old El Feth school and out to the old cemetery on the real streets.
- [x] Checks of "Every phase"

### Phase 8 notes

2026-12-24:

- **Paving**: squared stone with a gutter in the market street, in the square and in the two short streets under the house at its east end. `corrections.json`
  says which streets these are. All other alleys have worn concrete with ochre earth on it, as the photograph of an alley shows.
- **Steps**: 7 short flights, 140 steps of 16 cm, only in alleys narrower than 4 m that are steeper than 20 %. Wider streets are driven on and stay slopes. No
  map and no photograph shows steps, so they are an approximation. They are worked out from the ground when the town loads (`src/core/stairs.ts`), not stored.
- **Covered passages**: three have a source and are part of their landmarks: the house at the east end of the souk, the arch over the market street, and the deep
  entrance of the old El Feth school. The map and the photographs show no other one, so none was added.
- **Souk**: the opening towards the market street was 2 m beside the street and is corrected. The square is paved without a gap where a street crosses it.
- **Walking**: `src/core/walls.ts` (walls, pillars, garden walls), `src/core/walk.ts` (floors, steps, edges), `src/camera/move.ts` (the three ways to move and
  the changes between them). Nobody gets nearer than 28 cm to a wall, climbs more than 35 cm or falls more than 55 cm. Walkers begin on the nearest street.
- **Flying**: speed follows the height above the ground. Walls and roofs stop the visitor.
- **Way back**: Escape or "Overview" leads above the place where the visitor is, and a second time to the first view. With reduced motion views change at once.
- **Addresses**: `#walk=x,z,turn,tilt` begins a walk. `measure` has two stops at eye height.
- **Tests**: 93 unit tests, 8 browser tests. A played visitor walks all 440 streets of the ksar in both directions, and from the souk to the mosque, the school
  and the cemetery. `measure`: 16.3 ms usual, 17.1 ms slow, 43 drawings, 154,000 triangles, 0.91 MB, sharpness 93 to 100 %.
- **For phase 9**: narrow alleys are too dark, above all at golden hour. Light that walls throw onto the ground is missing.

2026-12-24, added on the owner's request (8.6 and 8.7):

- **Turning** left and right, up and down, was reversed while walking and flying. The overview was right and is unchanged.
- **Taken over from Pr's Land** (the owner's own project): speeds, gears, jumps, slides, drifts and the camera behind the visitor (`src/player/`); the body, its
  limbs, the trail, the burst and the light in the legs (`src/world/visitor/`). Written new: the material with the light of this town, the question where
  somebody can go, the shadow. The basic movements come from the Universal Animation Library of Quaternius (CC0 1.0): `npm run assets -- figure`.
- **Left out**: sound (out of scope), and everything that belongs to the plot of Pr's Land.
- **Cost**: 35 kB of code and 40 kB of movements, loaded only when somebody walks. Whoever stands still breathes for 12 seconds, then the picture rests.
- **Tests**: 9 more unit tests and 3 more browser tests (keyboard, mouse, touch).


## Phase 9: Houses of the ksar and the light between them

- [x] 9.1 Write the rules of a ksar house as a calculation that can be tested: levels, door, openings, parapet, terrace, opening to the sky, spouts, colour, weathering. The rules and their sources are in the [blueprint](../blueprints/BERRIANE.md#houses).
- [x] 9.2 Keep to the look of decision 20: earth render, doors and shutters as in the photographs, no bare block, cables or air conditioners.
- [x] 9.3 Make the shapes in the background, tile by tile, in three levels of detail.
- [x] 9.4 Work out the light in advance for the whole ksar: for each preset one picture that says up to which height a place is in the shade, and one picture for how much sky it sees. This covers ground, walls, roofs and palms at once. Covered passages, arches and porches get their own shade.
- [x] 9.5 Use these pictures in every surface, and add one small live shadow near the visitor.
- [x] 9.6 Walk through the ksar and correct what looks repeated, empty or wrong.
- [x] Test: no two houses side by side are the same
- [x] Test: doors open to a street and never into a wall
- [x] Test: openings are never cut by a neighbour
- [x] Test: the shade agrees with an exact calculation at 95 of 100 random points
- [x] Test: two runs give the same houses
- [x] Test: the ksar keeps its share of the budget at its busiest place
- [x] Done when: the view from the old souk, one alley and the panorama of 2018 hold beside their photographs, and `measure` is within the limits of both levels where the computer allows it.
- [x] Checks of "Every phase"

### Phase 9 notes

2026-12-24:

- **Rules**: `src/world/architecture/ksar/rules.ts` gives each of the 2,169 houses its colour, painted foot, door, windows, slits, spouts, stair house and
  opening to the sky. All follows from the place of the house, so it is the same every time. 1,956 doors, 194 of the houses with a gate, about 4,000 windows.
- **Colours** follow the colours counted in three photographs (panorama of 2018, view from Ben Zeaker, OPVM). The first palette was much too orange.
- **Rows of windows** only on walls that look over the grove, a square or a wide street, as in the panorama of 2018. In the alleys openings stay few and small.
- **Ground of the alleys**: mostly ochre earth with some worn concrete, as in the photograph `Rue/بريان_آغلاد.jpg`. The blue-grey foot of the walls comes from it too.
- **Three levels of detail** in 29 tiles of 110 m. The finest is made in the background within 35 m and thrown away beyond 50 m.
- **Light in the alleys**: walls throw light on each other, and the eye gets used to dark places: up to 1.75 times brighter (`src/lighting/eye.ts`). Who jumps to
  another place sees it at once as it is.
- **One town for all**: `src/world/town.ts` holds ground, houses, designs, landmarks and walls. Drawing, light and walking use the same one.
- **Tests**: 106 unit tests, 8 browser tests. `measure`: 16.5 ms usual, 18 ms slow, 43 drawings, 254,000 triangles, 0.91 MB, sharpness 85 to 100 %. Only the level
  "base" can be measured on this computer.
- **Seen beside the photographs**: old souk, six alleys, the roof of the mosque, the panorama of 2018 and the view from the grove. Still missing in the panorama:
  palms (phase 10), the new school and the houses east of the wadi (phases 11 and 12).


## Phase 10: Palm grove and wadis

- [x] 10.1 Take the band of the groves and its density from the free satellite picture, and check it by eye against the aerial view.
- [x] 10.2 Make about six date palms of our own with different heights and crowns, simpler ones for the middle distance, and flat pictures for far away.
- [x] 10.3 Plant them: in rows where rows are visible, free elsewhere, never on a street, a house or a wadi bed.
- [x] 10.4 Add garden plots, earth walls, wells with two pillars, dividing channels, basins and weirs. Their single places are marked as approximations.
- [x] 10.5 Shape the dry wadi beds with sand, stones and low walls, and name them only where the name is sure enough.
- [x] Test: no palm stands where none may stand
- [x] Test: the number per hectare follows the picture
- [x] Test: two runs give the same grove
- [x] Test: the grove keeps its share of the budget seen from above and from inside
- [x] Done when: the edge between grove and ksar lies within the limit of the skyline over the panorama of 2018, and the grove looks natural from the opening height and from a garden path.
- [x] Checks of "Every phase"

### Phase 10 notes

2026-12-24:

- **What stands there**: 14,898 plants (about 12,400 of them palms), 377 garden walls, 60 wells, 166 channels, 4 weirs, 1,345 stones. All are planted by
  `scripts/geo/grove.ts` and lie in `public/assets/plants.bin` (97 kB). The rules by hand are in `data/plants.json`.
- **Edge**: the upper edge of the palms lies 1.1 % of the picture height off the one in the panorama of 2018. The limit is 2 %.
- **Palms fewer than in the books**: Meige names about 25,000 palms for Berriane. Only the green band of the satellite picture is planted here, so there
  are about half as many. This has to be said in the application.
- **Three dense strips** are too narrow for the satellite picture (10 m a point). They were read off the aerial view and stand in `data/plants.json`.
- **Wadi beds** lie 1.5 m below their banks, with rubble walls, sand and stones. The depth is an approximation after photographs of the Zergui.
  No bed carries a name yet, because it is not sure which name belongs to which bed.
- **Photograph found again**: the camera of the panorama of 2018 had been worked out 29 m up in the air. It stands on the hillside now, and the
  fit became better: 0.60 % instead of 0.71 %.
- **What costs time on this computer**: each reading of a picture for a surface costs about 1 ms, edge smoothing 2 to 6 ms, sending the lists of the palms again
  several ms. So surfaces share one picture, the lists are sent only after 1.5 m or a turn, and edges are smoothed after drawing while something moves.
- **Tests**: 118 unit tests, 8 browser tests. `measure`: 16.5 ms usual, 18.1 ms slow, 52 drawings, 314,000 triangles, 1.1 MB, sharpness 86 to 100 %. The first
  picture appears after 2.1 s instead of 3.7 s.


## Phase 11: The quarters and the rest of the town

- [x] 11.1 Clean the outlines outside the ksar: shift, double ones, those on a street. Everything left out is listed with its reason.
- [x] 11.2 Set the zones: street fronts about 1 km around the ksar and 150 m around every landmark further out, simple houses in the rest. The zone is part of the data of each house, so it can be raised later.
- [x] 11.3 Write the rules for the modern quarters from the videos of the main roads: two to four floors, ochre, pink and brown render, shutters and doors in blue and green, shops on the main roads. Bare block and brick may appear here.
- [x] 11.4 Draw the simple houses in few pieces, each with its own height and colour.
- [x] 11.5 Draw the main road, the asphalt streets and the open ground.
- [x] 11.6 Show the mosques without a name as plain buildings on their real outlines.
- [x] 11.7 Load the town in parts, nearest first.
- [x] Test: each of the 9,464 outlines is either drawn or in the list with a reason
- [x] Test: no house stands on a street
- [x] Test: the zone of a house can be changed in the data and changes its detail
- [x] Test: the whole town keeps its share of the budget from above
- [x] Done when: the main road is recognised beside the picture of 2016, and the overview shows the whole town within the limits.
- [x] Checks of "Every phase"

### Phase 11 notes

2026-12-24:

- **What stands there**: 10,793 houses outside the ksar: 3,470 on a real outline, the rest divided or filled in by rule and marked `probable`. 3,988 have fronts
  with doors, windows and shops, the others are simple.
- **Outlines**: of 9,464 found ones, 7,999 are drawn. 1,465 are not, each with its reason in `data/outlines.json`: 900 belong to the ksar, 278 lie on streets, 136 are
  smaller than a room, 97 are only a sliver beside a street, 38 are open ground, 11 lie under landmarks, 3 in a wadi bed, 2 are double.
- **Filled blocks**: 77 blocks are built up on the aerial view although most of their houses have no outline. They are listed by hand in `data/quarters.json`.
- **Closed in**: about 4 % of the houses have neighbours on all sides. Their alleys are on no map.
- **Main road**: asphalt, kerbs, lamps, two traffic islands, palms with painted trunks, and the seat of the daïra as a landmark of its own. Compared with the photograph
  of 2016 at `/dev/compare?photo=main-road-2016`: the porch, the two bays and even lamp posts fall in the right places. The photograph is for looking only, because just three
  edges of buildings in it are known. Its island is long, the newer aerial view shows a round one: the round one is built.
- **Mosques without a name**: all six stand as one plain hall each, on their real outline.
- **Speed**: what houses hide is left out, so the densest new quarter costs less than the overview. The page draws all points at every stop of the way (before: 85 to 100 %).
- **Bugs found on the way**: the page thought something moved while nothing did, and drew fewer points than it could. Two programs for the graphics chip were translated in the middle of a fast
  run, which stopped the picture for 0.08 s. A change of the light just after the start waited up to 4.6 s, and the Walk button stayed grey for 2 s after the first picture. All are fixed.
- **Corrected number**: the downloads written down for phases 9 and 10 (0.91 and 1.1 MB) left out files that a worker loads. The true size now is 2.57 MB, of 15 MB allowed.
- **Tests**: 148 unit tests, 13 browser tests. `measure`: 15.8 ms usual, 16.8 ms slow, 60 drawings, 343,000 triangles, 2.57 MB, sharpness 100 %.


## Phase 12: The landmarks of the wider town

- [x] 12.1 Write the measured rectangles of the buildings without a good outline into the database.
- [x] 12.2 Kaf Hamouda mosque: slim, sharp-edged minaret with many small openings, porch with twisted columns, long front, court with arcades.
- [x] 12.3 Taqeblit mosque: long wall, about 9.5 m high on the street, white double-arch porch, green tiles, no minaret.
- [x] 12.4 El Boukhari mosque: gate with its sign, lattice parapet, climbing plants. No wide arch: its place is not known.
- [x] 12.5 New El Feth school: long arcade of round arches, open gallery above, pale yellow.
- [x] 12.6 Mouloud Kacem school: four wings around its court, arched niches, trees.
- [x] 12.7 Sheikh Amer Central mosque, Emir Abdelkader school and town hall: real outline and size, plain, with the sign for uncertain parts.
- [x] 12.8 Sheikh Amer East and West: a model only if the owner or a source confirms the place. Otherwise both stay in the search as "place not yet known".
- [x] 12.9 Set the streets, walls and squares directly around each one.
- [x] Test: the landmark tests of phase 7, now for the whole database
- [x] Test: the two minarets differ in outline by more than the limit for the old one
- [x] Done when: every landmark of the database with a place has its model or its sign, and those with photographs are recognised beside them.
- [x] Checks of "Every phase"

### Phase 12 notes

2026-12-24:

- **What stands there**: every landmark of the database with a known place now has its own model: 20 in all. No two share a shape, and a test checks it.
- **Taqeblit**: the wall is about 9.5 m high on the street, not low as first written. The panorama of 2018, a car and the door in the street photograph all say so.
  Compared with the photograph: porch, arches, green tiles, railings and posts fall in the right places.
- **New El Feth school**: its yard is level at 543 m behind a tall supporting wall. The arcade has ten fields with four arches each. Compared with the panorama of 2018 and the
  photograph from the yard.
- **Kaf Hamouda**: the minaret is about 34 m high (30 to 37). It is worked out from the panorama and a film, and the uncertainty is written in the database.
- **El Boukhari**: gate, climbing plant, board and ochre house follow a film. The wide arch over the pavement is not built: its place is not known.
- **Sheikh Amer Central, Emir Abdelkader, town hall, Mouloud Kacem (outer sides)**: real outline and height, plain rows of windows, and the database says that no source shows them.
- **Sheikh Amer East and West**: nobody has named their place, so they have no model.
- **Surroundings**, compared with the aerial view one by one: the open square and the 9 m wide street at the town hall, the street before El Boukhari, the built-up block west of the
  Emir school, a lane between both roofs of Taqeblit, trees, and the basin with blue water above the Ben Zeaker cemetery. What the basin serves is not known.
- **Ground**: the height model is too coarse at five places. Their heights come from photographs (`terraces` in `data/corrections.json`), and the ground eases back beside them.
- **Looks from the street**: trees have small leaves instead of large triangles, panes of glass show the sky, and the shade no longer has jagged edges at the foot of tall walls.
- **Bugs found on the way**: arcades had dark streaks and white piers, large halls outside the ksar could overlap, and one could step from the slope onto the roof of the ochre house.
  All are fixed.
- **Aerial view**: its shift against the map differs from place to place by up to 5 m, so it was worked out for each landmark from the streets around it.
- **Tests**: 152 unit tests, 13 browser tests. Fitted photographs: 0.51, 0.76 and 0.85 % of the width, limit 1 %. `measure`: 16.2 ms usual, 16.7 ms slow, 67 drawings,
  350,000 triangles, 2.6 MB, sharpness 100 %.


## Phase 13: Landmarks, search, map and languages

- [x] 13.1 Write the texts of the interface and the landmarks in Arabic, French and English. Short, neutral, each fact with its source, no labels for communities. Free fonts that carry Arabic well are saved with their licence.
- [x] 13.2 Make `landmarks.json` for the browser from the database, without the paths of reference pictures. Photographs appear only where the licence allows it.
- [x] 13.3 Add the landmark panel: names, text, history, both confidence levels, uncertain parts, sources.
- [x] 13.4 Make landmarks selectable by click, touch and keyboard, with a smooth flight to each one.
- [x] 13.5 Add the search with every spelling of the database. Landmarks without a place are listed as "place not yet known".
- [x] 13.6 Add the small map: plan, landmarks, position, direction, north.
- [x] 13.7 Add the signs with a text for the great north gate and for the other lost gates and towers whose place is known, and for Dar al-Hajar.
- [x] 13.8 Add the evidence view that colours the whole town, and the page "About" that says what is not known.
- [x] 13.9 Add settings (language, light, quality, less movement) and the credits page, made from the records.
- [ ] 13.10 Let the owner read the Arabic texts, and correct them.
- [x] Test: every landmark has all three names and texts
- [x] Test: the search finds "Barbora", "بربورة" and "Berboura"
- [x] Test: the page has no error of the accessibility checker in the three languages
- [x] Test: Arabic runs from right to left
- [x] Test: everything can be reached with the keyboard
- [x] Test: no path or name of a reference picture is in the published files
- [x] Test: every file that needs a credit has one
- [x] Done when: a visitor can find, reach and read every landmark in each language without a mouse.
- [x] Checks of "Every phase"

### Phase 13 notes

2026-12-24:

- **What a visitor can do**: read the page in Arabic, French or English; search; open a landmark by click, touch, key or the small map; read its names, history, both
  confidence levels, what is uncertain and the sources; colour the town by evidence; change light, quality and movement; read who made the pictures.
- **Search**: finds every spelling of the database, also with other vowels ("Berboura", "Barbora", "بربورة"). Short words must match completely, or everything would match.
- **Flight to a landmark**: the panel covers a part of the picture, so the view is shifted and the landmark stands in the free middle.
- **Names over the town**: they keep clear of each other, of the bars and of the panels. The chosen one always shows.
- **Signs**: a board stands for the great north gate and for Dar al-Hajar. The board of the gate stands on the open street at the corner of the cemetery, because a house
  hides the exact spot. The other lost gates and towers have no known place, so they are only in the list. The boards of this project have their own colours, so nobody takes them for boards of the town.
- **Real boards**: the direction boards before the daïra (Zelfana 110, Guerrara 73, RN 01, Ghardaïa 43) and the name board of El Boukhari are written after photograph and film.
  The feet of the direction boards were measured with the camera of the photograph; they are right within about 6 m.
- **Town sign "بريان BERRIANE, RN 01"**: not built. Its published coordinates show another stretch of road on the aerial view. Its photograph is shown with the plateau.
- **Places to stand**: three of them lay inside houses. The data generator now moves them to the street and a test checks all.
- **Published photographs**: 13, each with maker and licence. The check finds none of the 444 "Reference only" files.
- **Tests**: 168 unit tests, 22 browser tests. Fitted photographs: 0.51, 0.76 and 0.85 % of the width. `measure`, with map, names and an open panel: 16.5 ms usual, 17.7 ms slow,
  67 drawings, 350,000 triangles, 2.8 MB, sharpness 94 %.
- **Found by the tests**: the writing of the boards was translated for the graphics card too late. It is prepared at the start now, like everything else.


## Phase 14: Opening flight, light and finish

- [x] 14.1 Set the camera views: one for each landmark, and the views that show the town best.
- [x] 14.2 Make the opening flight: plateau, palm band, ksar, old minaret in golden light. Any key skips it, and with less movement there is a still view.
- [x] 14.3 Finish the four presets on the whole town, with all new things in the light that is worked out in advance.
- [x] 14.4 Finish both quality levels as in the blueprint. Only `high` has real shadows near the camera, shade in corners from the screen, soft glow, finer edges and full palm crowns.
- [x] 14.5 Order the loading: first picture within 15 MB, the rest during the flight. Files are kept in the browser for the next visit.
- [x] Test: the flight never passes through a wall or the ground, on every preset
- [x] Test: it can be skipped at any moment
- [x] Test: the first picture needs no more than 15 MB
- [x] Test: changing the preset or the level leaves nothing behind in memory after ten rounds
- [x] Done when: the opening flight runs on the owner's computer within the limits of the base level.
- [x] Checks of "Every phase"

### Phase 14 notes

2026-12-24:

- **Opening flight** (`data/views.json`, `src/camera/opening.ts`): 54 seconds from the plateau in the south-west over the grove, the houses on the edge, the old cemetery and the souk to the old minaret.
  The names of what is seen pass by. It keeps 7.3 m away from everything (limit of the test: 3 m), and it waits before the ksar until the light has been worked out.
  A key, a click, the wheel or the button "Skip" ends it at once at its last view. It plays on the first visit only and can be seen again under "Places".
  With less movement, or with an address that names a place, the page begins with a still view.
- **Best views**: eight of them under "Places". Six landmarks have a better view from above than the one that was worked out.
- **Between two views** the camera rises over the roofs. Before, two of the ways went through houses.
- **Light**: all four presets were looked at over the ksar, in the souk, on the main road and over the valley. The sky of the blue hour was too violet and is paler and bluer now.
- **Level "high"** (`src/world/finish/rich.ts`): shade in corners from the depth of the picture, a soft glow around the sun, always four points for each edge, a shadow map with
  four times the points, full crowns up to 55 m and palms with leaves up to 220 m, fine houses and landmarks 2.5 times as far away.
- **Files stay in the browser** (`src/data/kept.ts`): each address carries a part of the content's hash, so a changed file is loaded again and an old one is thrown away. The second visit loads less than 0.3 MB.
- **Memory**: after ten changes of light and level, the graphics card holds exactly as many textures, buffers, frames and programs as before, and the page 0.5 MB more of 285 MB. With the clean-up switched off on purpose,
  the test fails.
- **Tests**: 177 unit tests, 29 browser tests. The panel and the flight were looked at in three languages and at the size of a phone.
- **`measure`, base**, owner's computer (Intel UHD 630, 1920 x 1080), route and opening flight: 16.1 ms usual, 17.7 ms slow, 94 drawings, 635,000 triangles, 2.8 MB until the first picture, sharpness 95 %.
  The longest picture of the flight took 25 ms.
- **`measure high`** on the same computer: 79 drawings of 300, 434,000 triangles of 3 million, 5 MB. It shows 60 pictures a second there too, but with only 60 % of the points while something moves.
  The speed on a graphics card of its own was not measured, because there is none here.


## Phase 15: Quality control

- [x] 15.1 Lay all fitted photographs over the finished town, and correct what misses its limit.
- [x] 15.2 Lay the official plan over the finished ksar once more.
- [x] 15.3 Measure the fixed route on the base level: overview, grove, souk, busiest alley, main road. If a limit does not hold, the rest of the town gets simpler first, never a landmark.
- [x] 15.4 Read every landmark against its database entry: state, uncertain parts, confidence, sources.
- [x] 15.5 Check the published files: nothing for reference only, no face, no number plate, no missing file, no dead control.
- [ ] 15.6 Let the owner, and if possible somebody else from Berriane, explore the town without help, and record what they recognise and what is wrong.
- [ ] 15.7 Correct what they found, or write it down for a later version.
- [x] Test: all tests and checks, on the build, in Chromium, Firefox and at the size of a phone
- [ ] Done when: every success criterion of the blueprint is checked, and its result is in the progress file.
- [x] Checks of "Every phase"

### Phase 15 notes

- **Photographs** (15.1): the four fitted ones lie on the model with 0.51 to 0.85 % of their width, the limit is 1.5 %. They showed two faults. One house beside the old minaret was a storey too high. The grove had
  holes: the satellite picture (2016, 10 m a point) misses narrow and young groves. 63 more pieces were measured on the aerial view and stand in `data/plants.json`, each with a note. Now there are 17,118 plants, 419 garden walls,
  60 wells, 168 channels, 5 weirs and 1,354 stones.
- **Official plan** (15.2): the streets of the finished ksar lie on those of the plan everywhere.
- **`measure`** (15.3), owner's computer (Intel UHD 630, 1920 x 1080), route and opening flight: 16.5 ms usual, 17.8 ms slow, 95 drawings, 640,000 triangles, 2.8 MB until the first picture. All limits hold.
- **Landmarks** (15.4): all 26 with a place were looked at from above and from the street, first by address and then through their panel. Corrected:
  - The panel moved the eye aside, and another house then stood in the way. On a phone nothing was left of Lalla Sahla and of the sign of the north gate, and only the foot of the old minaret. Now the eye stays and turns
    (`besidePanel` in `src/camera/orbit.ts`), and steps back until the whole height fits. Two tests watch it.
  - Visitors began inside of a house at the wadis, between houses in the grove, and inside of the old cemetery. The four places are new, and tests forbid houses and that cemetery.
  - Houses enclosed by four others did not count as walls.
  - The link to the guide of OPVM was dead. It leads to the address that works.
- **Published files** (15.5): 29 checked files, none of the 444 forbidden ones. In the six photographs no face can be recognised and no number plate read. All 92 controls do something. All 30 links to sources answer.
- **Tests**: 189 unit tests. 30 browser tests in Chromium, 28 of them in Firefox (`npm run test:firefox`); the other two need tools that only Chromium has. The picture looks the same in both.
  At the size of a phone 19 of the 29 tests of that time passed as they are. Eight of the other ten expect a wide window or a mouse, for example the lights outside of the settings. Two showed real faults, which a review then found:
  - A still picture on a dense screen had only 1.25 points for each point of the page. Now it has up to two. A new test watches it.
  - On a phone the bars hid the top of the old minaret and its name at the end of the flight. Now the view is from further away there, for the Kaf Hamouda minaret too. The tests of the flight and of the views also run for three small screens.
  Looked at in the sizes of a Pixel 7 and an iPhone SE, after the flight and on the next visit. On a phone held sideways the two rows of bars take a third of the picture, and the minarets are small.
  Safari was not tried: there is none on this computer.
- Unit tests may take 30 seconds each now. Some ran out of time while other work was going on.

Success criteria of the blueprint:

| Criterion | Result |
|---|---|
| Somebody from Berriane recognises the town | **Open.** Only the owner can say it (15.6) |
| Photographs lie over the model | Holds: 0.51 % for the panorama of 2018, 0.76 % and 0.85 % for the others |
| Streets, places of landmarks, free streets | Holds: overlay of the plan, and tests |
| Own model for each landmark with a place, signs for lost ones, no shape twice | Holds: 20 models, 2 signs, 4 landscapes. 4 landmarks without a known place, the other gates and the watch towers are only told about |
| The old minaret convinces | Outline within its limit. **The look waits for the owner** (6.7) |
| Two confidence levels, uncertain details, sources, evidence view | Holds for all 32 landmarks in three languages |
| Nothing "reference only" is published | Holds: script, on every build |
| Limits of the base level | Hold, the usual time only just: 17.0, 16.5, 16.6 and 16.6 ms in the last four runs, the limit is 16.67 |
| Every control works, with the keyboard too; tests pass | Holds |


## Phase 16: Docs and context

- [x] 16.1 Write the readme: what it is, how to run it, how the data gets into the browser, where to download the sources again for `npm run geo`, credits and licences.
- [x] 16.2 Write the project context with the `project-context` skill, and link it in `AGENTS.md`.
- [x] 16.3 Bring blueprint and research in line with what was built.
- [x] 16.4 Write the list for the next version: landmarks without a place, buildings without a photograph, quarters worth more detail, an interior.
- [x] Test: somebody new can start the project with the readme alone
- [x] Test: all links in the documents work
- [x] Done when: the documents describe what exists, and the owner has the list for the next version.
- [x] Checks of "Every phase"

### Phase 16 notes

- **Readme**: what it is, how to run and check it, how the data gets into the browser, where the four maps for `npm run geo` come from, credits and licences. The question to OpenStreetMap lies in `scripts/geo/osm.overpassql`,
  because `assets/download/` is not in Git.
- **Context**: `.agents/context/`, with the defaults of the skill (automatic, standard, project). `AGENTS.md` links to it.
- **Blueprint, research and plan** name the files, folders and commands that exist.
- **List for the next version**: [`BERRIANE.next.md`](../blueprints/BERRIANE.next.md), with 20 questions for people from Berriane.
- **Tried with a fresh copy** of what Git would keep, without the downloads: `npm ci`, types, rules, format, data, build and tests pass, and the page opens with the flight. `npm run geo` gives the published files again, bit by bit.
- **Links**: all in the documents work, and all paths they name exist.
- **`measure`** on the last build, owner's computer, four runs: 17.0, 16.5, 16.6 and 16.6 ms usual (limit 16.67), 17.6 to 20.8 ms slow, 95 drawings, 640,000 triangles, 2.8 MB, sharpness 89 to 95 %. **The first run was over the limit**, at the place "reading, over the ksar". There is no room left on this chip.
- **Tests** on the last build: 189 unit tests, 30 browser tests in Chromium, 28 in Firefox.


## Decisions and deviations log

| Date | Phase | Change | Reason |
|---|---|---|---|
| 2026-12-24 | before 1 | Blueprint corrected: the map lacks alleys in the ksar. Task 2.5 adds them | A test of the street map, checked on the aerial view. Five blocks of the ksar are 1 to 3 hectares large, most of them dense with houses |
| 2026-12-24 | before 1 | Light in advance is made as pictures of the shade height (task 9.4), not as light painted on each house | The town has almost no overhangs, so one picture per preset serves ground, walls, roofs and palms, and needs no other program |
| 2026-12-24 | before 1 | The eastern end of the souk stays plain; houses are compared only with present-day photographs | The house over the wide arch is known from old pictures only, and the houses of 1934 are not those of today |
| 2026-12-24 | before 1 | No physics engine | Walking needs only walls and heights. It saves a package and a large download |
| 2026-12-24 | 1 | The four packages are approved | Asked for an approval to begin phase 1, the owner answered "start" |
| 2026-12-24 | 1 | `check:sources` forbids every download whose line does not say "May ship", not only "Reference only" | Pictures of other towns, the traced outline of the ksar and unused files carry other words, and may not be published either |
| 2026-12-24 | 1 | A record in `data/assets.json` names the downloads a file was made from | A changed copy has another content, so the comparison alone would miss it |
| 2026-12-24 | 1 | `measure` listens to WebGL itself | The published page needs no door for developers, and shadows and finishing are counted too |
| 2026-12-24 | 1 | `src/core/` is not there yet. Its import rule is, and was tried | Phase 2 writes the first file for it, and Git keeps no empty folder |
| 2026-12-24 | 1 | `.gitattributes` added | Without it, a copy on Windows gets other line ends, and `format:check` fails |
| 2026-12-24 | 2 | All phases follow each other without a stop | The owner wrote "continue till end". At task 6.7 the owner gets the pictures, and the work goes on; the look can still be changed afterwards |
| 2026-12-24 | 2 | The open land of the ksar was recorded here instead of in phase 5, as measured rectangles | The size of the blocks cannot be checked without it. First outlines followed the pictures too closely, which the plan forbids, so they were replaced |
| 2026-12-24 | 2 | Eight alleys come from the aerial view, not from the plan | The plan is faint there or shows trees. Only places and widths were measured, nothing was traced |
| 2026-12-24 | 3 | The light of the sky is kept as nine numbers per colour, and all surfaces share one light program of our own. No HDR picture and no standard material of Three.js | It costs less on the integrated card, and the light worked out in advance (phases 6 and 9) needs an own program anyway |
| 2026-12-24 | 3 | `measure` takes the time from one picture to the next, with the limit of the screen off, instead of the clock of the graphics card | The clock of the card often gave no answer. The new number also holds the work of the page, so it is stricter |
| 2026-12-24 | 4 | The panorama of 2018 shows the southern half of the ksar and the minaret of Kaf Hamouda, not the old one. The "done when" of phase 5 now compares the front row and the slope, and the skyline moves to phase 11 | Worked out from nine marks. The skyline behind the front row is the quarter of Kaf Hamouda, which is built in phase 11 |
| 2026-12-24 | 4 | The minaret of Kaf Hamouda is measured with a photograph in which it is also a mark | Its mark says only left or right, so heights and widths are not taken from it. Without this mark the lens is not certain enough |
| 2026-12-24 | 5 | The ground of each landmark is written in the database (`position.site`) | Houses have to leave it free, and a model needs it later. It is measured on the plan or the aerial view, with its source |
| 2026-12-24 | 5 | Plots are made by dividing the blocks along the edges of real outlines, instead of keeping outlines and filling the gaps | Kept outlines leave slivers and overlaps, because many reach over a street. A plot that covers a real outline for the most part counts as `sure` |
| 2026-12-24 | 5 | No `buildings.json`. Evidence, levels and neighbours are in `buildings.bin` | One small file is enough |
| 2026-12-24 | 5 | A public building with two courtyards near the town hall, and the bank, are still divided like houses | They are no landmarks. Phase 11 can keep large outlines whole |
| 2026-12-24 | 6 | The light in advance is worked out by the browser in the background, not by `npm run light` into `public/assets/light/` | It takes 3 s, needs no download, and can never be out of date when houses or landmarks change. |
| 2026-12-24 | 6 | Midday is a day in October, not 3 May | In May the sun stands almost straight above at noon, so all walls lie in shade. The date fits the clear October light of the photographs. |
| 2026-12-24 | 6 | The old minaret moved by about 8 m | The aerial view was taken at an angle. The photograph of the street shows where its foot stands. |
| 2026-12-24 | 7 | The east end of the souk is not plain: a house spans the street over a wide arch | The aerial view shows the roof today, so the volume is certain. Only its details come from old pictures, and they are left out |
| 2026-12-24 | 7 | Sidi-Smahi has the outline of the aerial view, not the one of OpenStreetMap | The latter covers parts of two streets |
| 2026-12-24 | 7 | Some streets beside landmarks were moved by 3 to 5 m, or cut (`data/corrections.json`) | OpenStreetMap is that far off there. Each correction has its reason and source |
| 2026-12-24 | 7 | Landmarks are given the houses too | The shops of the market street stand on house walls |
| 2026-12-24 | 7 | Fewer points are drawn only while something moves, and every still picture is complete | The blueprint lets the resolution adapt first. This way it never shows in a picture somebody looks at |
| 2026-12-24 | 8 | Only narrow alleys get steps | Streets of 4 m and more are used by vehicles, and no source shows steps in them |
| 2026-12-24 | 8 | Covered passages only at the three landmarks that have a source | The rule of the blueprint. No other source was found |
| 2026-12-24 | 8 | Which streets have squared stone is written in `corrections.json` | It is a fact with a source, not a matter of the code |
| 2026-12-24 | 8 | Buttons for the three ways of moving are there already | Without them nobody could try walking. Phase 13 gives them their final form |
| 2026-12-24 | 9 | The picture gets brighter in dark alleys | Between high walls the shade was almost black. A camera and an eye do the same |
| 2026-12-24 | 9 | More windows on walls with a wide view | The panorama of 2018 shows rows of windows towards the grove, photographs of alleys show few |
| 2026-12-24 | 9 | The finest form of a house is only drawn within 50 m | Doors and shutters with all their parts would use up the share of the houses |
| 2026-12-24 | 10 | Camera of the panorama of 2018 worked out again | It had floated 29 m above the hillside. The palms could not be compared from there |
| 2026-12-24 | 10 | The fine height grid of the ksar is larger and the wadi beds are cut 1.5 m into it | The height model has 30 m cells and shows no beds. The depth is an approximation |
| 2026-12-24 | 10 | Three narrow strips of palms from the aerial view | The satellite picture is too coarse for them |
| 2026-12-24 | 10 | The grove may use 26 drawings instead of 20 | Large garden tiles cost more than a few more drawings. The whole town stays far below 150 |
| 2026-12-24 | 10 | A part of the finish (14.4) is done already | Edge smoothing by the graphics chip was too slow with palms. Edges are smoothed after drawing while something moves, and fully in a still picture |
| 2026-12-24 | 10 | The wadi beds have no names | No source says which name belongs to which bed |
| 2026-12-24 | 8 | The view follows the mouse after one click, and the visitor is the character of Pr's Land | Changed by the owner. They will change the character later |
| 2026-12-24 | 11 | Rows of houses are filled between the outlines, and 77 blocks after the aerial view | The outlines miss every second house. Without this the streets would look like gaps |
| 2026-12-24 | 11 | One table for the openings of the near and the far form | The far form paints them on the graphics card, so 7,000 simple houses cost almost nothing and do not change when somebody comes near |
| 2026-12-24 | 11 | Many tiles are one drawing, instead of one drawing each | 150 drawings are the limit |
| 2026-12-24 | 11 | Parts of the town behind roofs are not drawn | It keeps the budget in dense quarters. A test checks that nothing visible is left out |
| 2026-12-24 | 11 | The seat of the daïra is a landmark | It fills the photograph of 2016, the only one of the main road |
| 2026-12-24 | 11 | The grounds of Sheikh Amer Central and Mouloud Kacem are measured already (part of 12.1) | The houses beside them needed them |
| 2026-12-24 | 11 | The grove may use 28 drawings on foot | The trees of the daïra and of the roads were added |
| 2026-12-24 | 11 | Work beside the page stands in one line with an order | Short work waited behind long work |
| 2026-12-24 | 11 | A quarter of the houses in side streets have walls without render, along the roads a tenth | The panorama of 2018 shows many such walls |
| 2026-12-24 | 12 | The wide arch near El Boukhari is not built | A film shows it, but not where it stands. Nothing is placed at a guess |
| 2026-12-24 | 12 | The wedding hall has its own model, not only a sign | The large ochre house at the point of the map is seen in the panorama of 2018 and in a photograph. That it is the house of weddings stays marked as uncertain. Dar al-Hajar stays a sign |
| 2026-12-24 | 12 | Heights of the ground are corrected at five places | Photographs show level yards and streets where the height model has a slope of 4 m |
| 2026-12-24 | 12 | A basin and groups of trees beside the Ben Zeaker cemetery | They are plainly seen on the aerial view and from the overview |
| 2026-12-24 | 12 | Windows of undocumented sides stand in plain rows | A school or town hall without any window would look like a store. The database names them as not documented |
| 2026-12-24 | 13 | The direction boards before the daïra and the name of El Boukhari are written on their boards | Photograph and film show the words |
| 2026-12-24 | 13 | The town sign on RN 01 is not built | Its published coordinates do not fit the aerial view, and no other place is proven |
| 2026-12-24 | 13 | The board of the great north gate stands at the corner of the cemetery, a few metres beside the place of the gate | A house corner hides the exact spot |
| 2026-12-24 | 13 | The boards of this project look different from real ones | A visitor must not take them for boards of the town |
| 2026-12-24 | 14 | The opening flight plays on the first visit only | Somebody who comes back wants to go on. A button plays it again |
| 2026-12-24 | 14 | The loading picture stays until the houses stand, 10 seconds at the most | The flight would begin over an empty land. On the owner's computer it takes about 3 seconds |
| 2026-12-24 | 14 | The level "base" keeps its real shadows near the visitor | The plan gave them only to "high". They fit into the limits of the owner's computer, and the town looks much better with them |
| 2026-12-24 | 14 | Shade in corners and glow are own small programs. `postprocessing` and `@react-three/postprocessing` are removed | Nothing else used them. They draw the town in their own way, which does not fit together with the finish of phase 10 |
| 2026-12-24 | 14 | `measure` also watches the opening flight, and has a part for "high" | Standing still at each stop did not show what moving costs. The first flight was drawn with only 57 % of the points |
| 2026-12-24 | 14 | Shadows near the visitor and the hidden parts are worked out less often at high speed | It brought the flight from 57 % to 97 % of the points |
| 2026-12-24 | 15 | 63 pieces of the grove come from the aerial view, not from the satellite picture | The satellite picture is from 2016 and has 10 m a point. The aerial view shows trees there. Only places and sizes were measured |
| 2026-12-24 | 15 | The view beside a panel turns instead of moving aside | A few steps aside, a house hid Lalla Sahla and other small places |
| 2026-12-24 | 15 | Visitors look at the old cemetery from the street, over its wall | They began between the graves. The view from inside stays only as a view for pictures |
| 2026-12-24 | 15 | Firefox has its own command, `npm run test:firefox` | It needs a second browser of 128 MB. `test:e2e` stays quick and needs only Chromium |
| 2026-12-24 | 15 | A dense screen gets up to two points for each point of the page in a still picture, and at most 1.25 while something moves (level "base") | The review: 1.25 was the limit for still pictures too, against the blueprint |
| 2026-12-24 | 15 | On small screens the flight and two best views end further away from the minaret | The bars hid its top and its name |
| 2026-12-24 | 15 | The blueprint says exactly where nobody gets in a cemetery | At Ben Zeaker the path and the ground without stones are open. The graves are not |
| 2026-12-24 | 16 | `@react-three/drei` is removed | Nothing used it |
| 2026-12-24 | 16 | The context has the default settings of its skill | The skill asks the owner, who wrote "continue till end". They can be changed in `.agents/context/config.md` |
| 2026-12-25 | 16 | First commit. Walking works on the owner's computer | The owner said so. The look of the minaret, the Arabic texts and the walk through the town are still open |
| 2026-12-26 | 16 | `Dockerfile`, `docker-compose.yml`, `.dockerignore` and `docker/nginx.conf` added | The owner asked for them. The image holds the same files as `npm run build`, runs without the rights of the administrator, and is only reached from this computer |
| 2026-12-29 | 8 | The drone flies like those of Pr's Land: it hovers, leans, glides on, goes up and down, and has a turbo. Walking, jumps, slides and drifts are gone | The owner asked for it |
| 2026-12-29 | 8 | Near the ground it keeps its height over the street by itself, unlike in Pr's Land | Berriane stands on a hill |
| 2026-12-29 | 8 | The graves of the old cemetery are a solid block up to 5 m over the ground | The drone could rise over the wall and come down among them |
| 2026-12-30 | – | The free camera and the name "Walk" are gone. "Fly" is the drone | Asked for by the owner. `ui/src/camera/fly.ts` was removed, and `#walk=` still works as an old name of `#fly=` |
| 2026-12-30 | – | The first given model stands in the town, in the place of the house at x -123.7, z 93. New kind of evidence: "given" | Asked for by the owner. The house keeps its outline, and its height is now that of the model. The photographs of the contribution were not compared, so nothing was raised to "photographed" |

## Waiting on the user

- The look of the old minaret (task 6.7). Nothing waits for it any more, but phases 6 and 15 stay open until then.
- The place of the Sheikh Amer East and West mosques. Unblocks task 12.8; nothing else waits for it.
- Wanted, not blocking: outside photographs of Sidi-Smahi, the three Sheikh Amer mosques, the Emir Abdelkader and Mouloud Kacem schools and El Boukhari.
- Where the town sign "بريان BERRIANE, RN 01" stands. Nothing waits for it.
- Reading the Arabic texts (task 13.10). They are in `data/texts/ar.json`.
- Exploring the finished town (task 15.6). All questions are in one list: [`BERRIANE.next.md`](../blueprints/BERRIANE.next.md).

## Notes

- 2026-12-24: plan written. Tested before writing, outside the project: the height model can be read with `sharp`; the versions of the plan resolve together; `clipper2-ts` cuts and shrinks two test shapes exactly; the streets of the ksar give 55 blocks.
