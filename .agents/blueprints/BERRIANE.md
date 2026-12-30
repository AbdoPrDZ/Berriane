# Blueprint: Berriane, a 3D reconstruction

Status: **the first version is built** (2026-12-24). It waits for the owner, who has to try it and judge the old minaret. The
[progress file](../plans.progress/BERRIANE.progress.md) says what exists.
Written from the owner's brief [`PROMPT.md`](../../PROMPT.md) and the owner's later instructions (2026-12-24).
Code always wins over this document.

| Document | Holds |
|---|---|
| This file | Goal, decisions, systems, risks |
| [`BERRIANE.research.md`](BERRIANE.research.md) | What is known about the real town, how sure it is, what is missing |
| [`BERRIANE.next.md`](BERRIANE.next.md) | What the first version leaves open, and questions for people from Berriane |
| [`data/landmarks.json`](../../data/landmarks.json) | The landmark database: names, coordinates, history, pictures, confidence |
| [`assets/download/INDEX.md`](../../assets/download/INDEX.md) | Every collected file, with source, licence and permitted use |

## Goal

Somebody from Berriane (بريان) opens the application in a browser and recognises the town: its old minaret, its mosques, its schools,
its souk, its streets. They fly over the ksar on its hill between the palm groves, walk to the places they know, and can tell
everywhere what is documented and what is an approximation.

## Why

- No 3D model of Berriane exists that we know of. Pictures of other M'zab towns are passed around as Berriane.
- The ksar has been national heritage since 1998, and much of it is being rebuilt with modern houses.
- What is known is scattered: an official plan whose public address is dead, local web pages, old postcards, videos.

## What there was at the start

- The brief, two skills, the collected resources (about 1.6 GB) and the landmark database. No code.
- **Good evidence** for: the plan of the ksar, the streets, the old minaret with its height, the Barbora and Kaf
  Hamouda mosques, both El Feth schools, the souk, Lalla Sahla, the cemeteries, the palm groves.
- **Partial evidence** for house outlines. The data has 9,464, but in the ksar it covers only about 55 % of the ground between the
  streets, joins neighbouring houses, and lies several metres too far west.
- **Weak or no evidence** for: the outside of the mosques Sidi-Smahi and Sheikh Amer and of the Emir Abdelkader school, the place of two
  of the three Sheikh Amer mosques, most heights, the exact ground in the ksar, the place of the lost gates and towers.
- **The owner's Pr's Land project**, a 3D city in the browser with the same tools. It gives library versions that work together, a
  way to fetch and shrink assets, a measuring script, and real measurements on the owner's computer (Intel UHD 630, 1920 x 1080):
  135 draw calls and 772,000 triangles took 12.2 ms for a typical picture and 15.2 ms at the busiest place.

## Decided

User decisions, 2026-12-24, from the brief:

1. **Research comes before modelling**, and the findings are delivered first.
2. **It is Berriane itself.** Not a generic desert town, and never another M'zab town.
3. **The old minaret has the highest priority.** It has to convince from far, from the middle distance and from close by.
4. **Three.js is the engine**, with physically based materials and natural Saharan colours.
5. **Four lighting presets**: golden hour (the default), midday, sunset, blue hour.
6. **Order of building**: terrain, footprint of the ksar, main mosque and minaret, important old buildings, streets, surrounding
   houses, palm groves, modern town, details.
7. **Approximations are told apart from verified structures.**
8. **The visitor can** orbit, fly through the streets with a drone, move smoothly between views, click landmarks and read about them,
   search for places, and see where they are on a small map. An opening flight ends at the minaret.
9. **It works**: no broken imports, missing files, placeholders or dead controls.

User decisions, 2026-12-24, given while the research ran:

10. **All collected material is saved in `assets/download/`**, instead of the `/references` folder of the brief.
11. **The Pr's Land project is the model** for the setup and for handling assets.
12. **Strictly Berriane.** Ghardaïa city, Beni Isguen, Melika and Bounoura are never the model. Regional M'zab references only fill
    missing details and never replace verified buildings of Berriane. Every downloaded picture is labelled with its real location and
    source.
13. **The official OPVM plan positions the landmarks of the ksar.** OpenStreetMap and satellite pictures position the others. Nothing is
    placed at random, and the real relation of streets and quarters is kept.
14. **The wider city is rebuilt, not only the ksar**: schools, mosques, public buildings, old quarters and the streets around them.
15. **These landmarks are included.**
    - Schools: old El Feth, new El Feth, Mouloud Kacem Naït Belkacem, and Emir Abdelkader if the references allow it.
    - Mosques: Barbora (المسجد العتيق), Taqeblit (المسجد القبلي), Kaf Hamouda, Sheikh Amer, Imam El Boukhari, Imam Malik, Sidi-Smahi.
    - Others: Lalla Sahla, the house of the Harazliya, the souk, the historic cemetery, the old gates and defences, neighbourhood
      squares, the palm grove, the wadis and the plateau.
    - **Changed 2026-12-24 (user decision):** Imam Malik and the house of the Harazliya are removed, and Sheikh Amer means three mosques. See
      decisions 21 to 23.
16. **Every important landmark gets its own 3D model.** A known school or mosque is never a generic building, and the mosques do not
    share one architecture. The outline of each minaret is its own.
17. **A separate landmark database** holds the Arabic, French and English names, coordinates, category, history, reference photographs
    and the confidence of the reconstruction.
18. **Where photographs are missing**, the general look comes from reliable local documents, and uncertain details are clearly shown as
    uncertain.
19. **Recognition comes first.** The right place and the right character matter more than size or impressive graphics.

User decisions, 2026-12-24, answers to the open questions:

20. **Ordinary houses of the ksar show today's town, calm.** Earth render, doors and shutters as in the photographs, but no bare block, cables
    or air conditioners. Landmarks are shown as they are today.
21. **The Imam Malik mosque is removed** from the landmarks.
22. **All three Sheikh Amer mosques are included**: Central, East and West. Each gets its own entry and its own model.
23. **The house of the Harazliya (دار العرش الحرازلية) is removed** from the landmarks.
24. **Lost gates, towers and the wall are shown by signs with a text**, where the place is known. No models of them.
25. **The first version has this scope, and it is improved later**: full detail in the ksar, own models for the landmarks, good street
    fronts about 1 km around the ksar and 150 m around each landmark, simple houses at their real place in the rest of the town, no
    interiors.

User decisions, 2026-12-24, given while the town is being built:

26. **After one click the view follows the mouse**, without holding a button, as in Pr's Land. Escape gives the mouse back. Turning to the right
    turns the view to the right.
27. **The visitor is a drone**, seen from behind: the one of the owner's Pr's Land, chosen on 2026-12-27 in place of its robot. It has its own folders,
    and the town does not depend on it. Since 2026-12-29 it also moves like the drones there, and no longer like a person who walks and jumps.
    Since 2026-12-30 it is the only way to fly: the owner took away the free camera and the name "Walk".

Choices made while designing (changeable without asking):

- **The ordinary town is generated from real data; landmarks are modelled one by one.** Real streets and outlines give the layout, and
  rules taken from photographs of Berriane give the look. Nobody draws 9,000 houses by hand.
- **Landmarks are shown in their present state.** Old pictures that show a lost state (the mosque before 1958, the lone Lalla Sahla) go
  into the text of the panel, not into the model.
- **Detail is a setting of the data, not of the code.** Each house carries its zone, and each landmark its kind of model. So a quarter or a
  landmark can be improved later without rebuilding the rest (decision 25).
- **Confidence has two parts**, position and look, because many buildings have a sure place and an unknown face. See "Evidence".
- **A place that is not known is not guessed.** The landmark appears in the search as "place not yet known", without a point on the map.
- **Vite, React and React Three Fiber with TypeScript**, as the brief recommends. Libraries that Pr's Land also uses get its versions.
  No server is needed. **Superseded 2026-12-26 (user decision):** accounts get a backend, see [`COMMUNITY_BACKEND.md`](COMMUNITY_BACKEND.md).
  The town itself still works without it.
- **Three languages**: Arabic from right to left, French and English. The database needs all three names anyway.
- **The owner's computer has to run it well**, so the picture has quality levels. See "Quality levels".
- **Light is worked out in advance.** The town never moves and there are only four presets. Large shadows and the shade between houses
  are worked out once, in the background while the town loads, so narrow alleys look right without a costly effect.
- **The sun is real.** Each preset uses the true position of the sun over Berriane. The evening is that of 3 May, the date of the 2018 panorama.
  Midday is 20 October at 11:30: in May the sun stands so high at noon that no wall gets light.
- **Photographs are compared by position, not by eye.** The camera position of each main photograph is worked out, and a developer view
  lays the photograph over the model.
- **Everything is built as if it will be published**: nothing marked "reference only" gets into the application, not even as a texture.
- **Texts about places are neutral and carry their source.** Religious communities are not labelled, also where a source or an old
  postcard does so. Past unrest is not a subject.
- **Cemeteries are shown with respect**: ground, walls, shrines and plain stones, a short text, no names of the dead, no walking on
  the graves.
- **No recognisable people, faces or number plates**, also not in textures.

## The world

### Zones

| Zone | Extent | What is there | How it is made |
|---|---|---|---|
| Landmarks | Anywhere in the town | Own models, with the street and the walls around them | One by one, from the database |
| A, the ksar | 26.5 ha inside the ring road | Full detail: walls, doors, openings, parapets, terraces, courtyards, passages, paving | Real streets, blocks between them, house plots as described under "Houses" |
| B, quarters and grove | About 1 km around the ksar, and about 150 m around every landmark further out | Street fronts with doors, shutters, shops and balconies; palms, garden walls, wells, channels | Real outlines, rules for the modern quarters; palm band from the satellite picture |
| C, the rest of the town | The remaining outlines, 9,464 in total | Each house at its place with its own height and colour, openings drawn in the material | Real outlines, drawn in few pieces |
| D, the land | Up to the horizon | Hills, plateau, haze | Height model |

### Position and units

One unit is one metre. The origin is 32.8300 N, 3.7650 E, in the middle of the ksar; x points east, y up, z south. All geographic data
is converted once, by the scripts. The application never handles degrees, except to show them.

A landmark is tied to its building, by an outline where one exists and otherwise by a measured length, width and direction, not to a map
point: several points in OpenStreetMap lie on the street beside the
school or mosque they name. The database says for each one how the building was matched.

### Ground

The height model has 30 m cells and measures roofs and treetops. So the ground under the ksar and the groves is estimated: the lowest
surface of the surroundings, smoothed, then corrected with the photographs and with the rule that streets run without steps where the
plan shows none. One function answers how high the ground is, and everything that stands or walks asks it. The rocky outcrops of the
eastern edge are modelled, because the plan and the photographs show them.

### The old minaret and the Barbora mosque

The minaret is built by hand from the [measures in the research](BERRIANE.research.md#the-old-minaret-and-the-barbora-mosque): 19.50 m
high, about 4.6 m wide at the street and 1.4 m at the openings, about 12.6 m of it above the terrace wall. Square, evenly tapering, soft edges, four
horns with a dipping wall between them, one roundish opening per face, small slits. The render is yellow-ochre, with fine cracks,
weathering and hand-made unevenness. Three levels of detail, one outline. The width stays a setting.

The mosque around it is the building of 1960: ochre walls with a brown-red foot, green shutters and doors, roof terrace with turquoise
walls, eight-sided skylight, pale-blue dome. Its inside cannot be entered.

### Landmarks

What each model must show, so that it is recognised. Full data and pictures are in the database.

| Landmark | Model shows | Position | Look |
|---|---|---|---|
| Old minaret, Barbora mosque | See above | Sure | Photographed |
| Kaf Hamouda mosque | Slim, sharp-edged minaret with many small openings; porch with twisted columns; long ochre front; court with arcades | Probable | Photographed |
| Taqeblit mosque | Long ochre wall, about 9.5 m high on the street, white double-arch porch, green tiles, no minaret | Sure | Partly |
| El Boukhari mosque | Gate with sign, lattice parapet, climbing plants. The wide arch seen in a film is left out until its place is known | Sure | Partly |
| Sidi-Smahi mosque | Outline measured on the aerial view, beside the old cemetery (the one in OpenStreetMap is too large). The panel says that a text names a minaret; it is not modelled until a picture is found | Sure | Unknown |
| Sheikh Amer Central mosque | Large flat hall with the long school wing, real size | Probable | Unknown |
| Sheikh Amer East mosque | Nothing under this name until its place is confirmed. The candidate, a large hall in the east, stands as a mosque without a name | Unknown, one candidate | Unknown |
| Sheikh Amer West mosque | Nothing until its place is confirmed | Unknown, only the quarter is likely | Unknown |
| Old El Feth school | Long building of bare stone on the slope, deep dark entrance, small white windows, buttresses, retaining wall | Probable | Photographed |
| New El Feth school | Long arcade of round arches, open gallery above, pale yellow | Sure | Photographed |
| Mouloud Kacem school | Broken outline, ochre walls with arched niches, court with trees | Probable | Partly |
| Emir Abdelkader school | Wings around a court with a large tree | Sure | Unknown |
| Old souk, market street | Paved square with arcades, west end over four arches; narrow shopping street with coloured shutters. At the east end a house spans the street over a wide arch: the aerial view shows its roof, old pictures show the arch. Its balcony and windows are left out until a present-day picture is found | Sure | Photographed |
| Lalla Sahla | Turquoise open cube, cream dome, low wall, shops around | Sure | Photographed |
| Old cemetery, Ben Zeaker cemetery | White shrines, plain stones, walls, prayer terrace | Probable | Photographed |
| Rampart houses | Tall blind walls on boulders | Probable | Photographed |
| Sheikh Ammi Amer shrine | White terrace, shrine with a pointed dome, the view of the town | Unknown, to be worked out from its view | Photographed |
| Palm grove, wadis | See "Palm groves" | Sure, names of single beds probable | Photographed |
| Town hall | Real outline | Sure | Unknown |
| Seat of the daïra | Long ochre building on the main road, higher northern part, porch with a deep arch and a flag, garden with palms behind a fence of panels. Added because the photograph of 2016 shows it so well | Sure | Partly |
| Wedding hall | The large ochre house at the point of the map: two rows of tall windows, flat roof. That this is the house of weddings is marked as uncertain | Probable | Partly |
| Dar al-Hajar | A sign and a text, until it is clear which building it is | Sure | Unknown |
| Gates, towers, wall | A sign and a text where the place is known | Great north gate probable, others unknown | Text and one engraving |

**Where the look is unknown** the building still gets its own model: real outline, real size from the aerial view, entrances and features
only if a text or picture gives them, and quiet walls elsewhere. A thin sign on the model and a sentence in the panel say what is
missing. No arch, dome or minaret is invented to make it look finished.

### Houses

**Where the houses stand.** The streets of the map are at the right place, but some alleys are missing: five
blocks of the ksar are 1 to 3 hectares large, most of them dense with houses. The missing alleys are measured on
the official plan and marked `probable`. The machine-made
outlines are not reliable enough alone, so the scripts combine both:

1. The outlines are shifted to fit the streets, about 5 m to the east for the town and about 8 m in the ksar.
2. The streets cut the ksar into blocks. An outline of the size of one house, inside a block, is kept as a real plot.
3. Outlines that join many houses are divided, and gaps in a block are filled with plots of the usual size (about 70 m²), along the
   street. These plots are marked `probable`.
4. Gardens, cemeteries, squares and rock stay open, as the plan and the satellite picture show them.
5. Around landmarks the result is checked by eye against the plan and the photographs, and corrected in `data/corrections.json`.

**How they look.** Each plot gets its own seed, so it always looks the same and never like its neighbour. The rules for the ksar:

- two levels and a terrace with a parapet, some with one level or three; edges softly rounded, walls slightly uneven;
- few and small openings, never a grid of windows; one street door, larger than inner doors;
- a central opening to the sky on larger houses;
- render in ochre, sand, pink-brown and muted white, with a darker foot, stains below spouts, and stone showing through;
- touching houses share their walls, and gaps smaller than about 0.6 m are closed, because they are errors of the data;
- covered passages only where a source shows one, or marked as an approximation.

**Outside the ksar** the found outlines are pieces of long rows, with whole houses missing between them. So:

1. Every part of the town gets its own small shift, because the picture the outlines were found in leans differently from hill to hill.
2. Outlines that stand close together form one row. In blocks that are built up on the aerial view the gaps are filled with houses of the usual
   size (100 to 165 m²), marked `probable`. These blocks are listed in `data/quarters.json`.
3. Schools, mosques without a name, workshops and other large buildings stay whole.
4. `data/outlines.json` tells what became of each of the 9,464 outlines. None is left out without a reason.
5. Each house has a zone: `fronts` (doors, windows, shops) or `simple`. `zones.changes` in `data/quarters.json` can change it for any place.

The rules for the modern quarters come from the videos of the main roads: two to four floors, ochre, pink and brown render, bare block
and brick, metal shutters and doors in blue and green, shops at street level on the main roads. One table says which opening each bay of
a wall gets. The near form builds it, and the far form paints it, so nothing changes when the visitor comes closer.

**The main road** has asphalt with dusty edges, kerbs in red and white, lamps, palms with trunks painted white, and two traffic islands before
the daïra. Their look comes from the photograph of 2016 and the videos. The single places of lamps are approximations.

Heights come from photographs where a house can be recognised, compared with the known height of the minaret, and otherwise from the rule.

### Palm groves

The band of the groves comes from the satellite picture, not from OSM. Density follows the picture: rows where rows are visible, free
planting elsewhere. Several palms of our own making, with different heights and crowns, drawn as instances, and flat pictures far
away. Below them garden plots, low earth walls, wells with two pillars, channels, basins and weirs like those in the photographs. The
wadi beds stay dry, with sand and stones, 1.5 m below their banks. They carry no name until a source says which name belongs to which bed.

Strips that are too narrow for the satellite picture, and groves that are younger than it (2016), are measured on the aerial view and stand in
`data/plants.json`.

## Evidence

Two questions are answered for every landmark and every house:

| Position | Means | Look | Means |
|---|---|---|---|
| `sure` | A map or plan names it there | `photographed` | The outside is seen in photographs of this very building |
| `probable` | Matched by clues, which the database lists | `partly` | Only a part or one side is seen |
| `unknown` | Not located, or only roughly | `unknown` | No outside photograph |

An ordinary house has a `sure` position if its own outline exists, a `probable` one if its plot was filled in, and an `unknown` look, because
it comes from the rules. Single palms, walls, wells, channels,
weirs and stones in the grove, the depth of the wadi beds, and covered passages without a source are approximations.
A house whose model somebody gave has a colour of its own, "given": its look comes from a person, and nobody has compared it with photographs.

The visitor sees both answers, the uncertain details and the sources in the panel of a landmark. An evidence view colours the whole town.
An "About" page says in plain words what is not known. The result is called a reconstruction, not a digital twin.

## Data and interfaces

### From the sources to the application

```text
assets/download/            everything collected. Ignored by Git. INDEX.md records source and licence
data/landmarks.json         the landmark database, edited by hand, with sources
data/corrections.json       corrections of streets, outlines, heights and ground, each with its reason
data/open-land.json         cemeteries, gardens, squares and rock inside the ksar
data/quarters.json          zones, filled blocks and large buildings outside the ksar
data/plants.json            groves, trees and water works that the satellite picture does not show
data/outlines.json          made: what became of each found outline
data/photos.json            photographs with known points and the camera worked out from them
data/pictures.json          photographs that the page shows, with maker and licence
data/views.json             the opening flight and the best views
data/texts/                 texts in Arabic, French and English
data/assets.json            made: source and licence of every published file
data/reference-only.json    made: content of all reference-only files, as a list of hashes
   |  npm run geo           convert to metres, clean, combine, give each thing its evidence
   |  npm run facts         landmarks, views and credits for the page
   |  npm run assets        shrink surfaces and photographs, letters, movements
   v
ui/public/assets/              what the browser loads
```

| File in `ui/public/assets/` | Holds |
|---|---|
| `terrain.bin` | Ground heights and material weights, finer around the ksar and its grove, with the wadi beds cut in |
| `buildings.bin` | Houses of the ksar: plot, neighbours, heights, evidence |
| `given.bin` | Buildings whose model somebody gave, each in the place of a house |
| `quarters.bin` | Houses outside the ksar, also with kind and zone. Tile by tile, the nearest first |
| `streets.json` | Centre lines, widths, surface |
| `sites.json` | The ground of each landmark |
| `plants.bin` | Position, height, kind and turn of each palm and tree; garden walls, wells, channels, weirs, stones |
| `landmarks.json` | Made from the database: names, positions in metres, confidence, sources, the views from above and from the street. The texts are part of the page, one file for each language |
| `views.json` | The opening flight and the best views, made from `data/views.json` |
| `textures/`, `photos/`, `fonts/` | Surfaces, photographs beside the landmarks, letters with their licences |
| `credits.json` | Credits of everything that needs one |

A record of the database, shortened:

```json
{ "id": "el-feth-old", "name": { "ar": "…", "fr": "…", "en": "Old El Feth Quranic School" }, "category": "school",
  "position": { "lat": 32.832, "lon": 3.7659, "footprint": null, "confidence": "probable", "basis": "…" },
  "appearance": { "confidence": "photographed", "today": "…", "past": "…" }, "stateShown": "today", "model": "dedicated",
  "history": [{ "year": 1927, "text": "…", "source": "laasaker" }], "photos": ["…"], "uncertain": ["…"] }
```

The database is in English. What visitors read is in `data/texts/`, in three languages. The owner should read the Arabic ones.

### Parts of the application

| Folder | Responsibility |
|---|---|
| `ui/src/core/` | Calculations without React and Three.js: coordinates, ground, shapes, walking, sun. Used by the scripts, the application and the tests |
| `ui/src/data/` | Loads and checks the files above |
| `ui/src/world/terrain/`, `architecture/`, `vegetation/` | Shapes and materials. They know nothing about the interface |
| `ui/src/world/landmarks/` | One module per landmark, chosen by its id |
| `ui/src/world/signs/` | Boards: signs for lost places, direction boards, names on buildings |
| `ui/src/lighting/` | Sun, sky, light of the surroundings, haze, presets, shadows |
| `ui/src/player/` | How the drone of the visitor flies, and the camera behind it. Calculations, without React and Three.js |
| `ui/src/world/visitor/` | The drone, made in code: its shape, its propellers, and the light around it. Loaded when somebody walks |
| `ui/src/camera/` | Orbit, flight, keys, mouse and fingers, transitions, the opening flight |
| `ui/src/store/` | What is open, the settings, the language, the way of moving |
| `ui/src/ui/` | Panels, search, small map, settings, evidence view |
| `ui/src/dev/` | Comparison with photographs, measurements. Not part of the published build |
| `scripts/` | Prepare the data, check and measure. Never run in the browser |

### Moving around

- **Orbit** for the overview, **flying** the drone with keys, mouse and touch, with walls that cannot be crossed and a way back to the overview
  that always works.
- **Flying** is seen from behind the drone, or through its own camera, which begins at 1.7 m (key V). Addresses that begin with `#fly=` open through
  the own eyes, because they are used to compare with photographs.
- **The drone** begins 1.5 m over the street. Up to 9 m it keeps its height over the ground by itself, because Berriane stands on a hill. Higher up it stays level. It
  goes from 0.55 to 62 m over the ground. It leans into its way, glides on, and comes back a little from a wall. It may pass wherever a person could, although its guards
  are a little wider.
- **On a touch screen only the street is seen while flying**, with one button that brings the bars back.
- **Speeds are those of the drones of Pr's Land**: 9, 19 and 34 metres a second. Space goes up and C goes down.
- **Walls and roofs stop the drone.** It can fly over houses, but houses are solid up to their roofs, so nobody gets into courtyards or looks into
  homes. Graves are solid up to about 5 m over them, so nobody flies low over them or comes down among them. In the Ben Zeaker cemetery only the path and the ground
  without stones are open.
- **The mouse** turns the view after one click. The first Escape gives it back, the next one leads to the overview.
- **The visitor throws a real shadow.** The town's shade is drawn once and kept, and only the points around the visitor are drawn each time.
- **No sound**: Pr's Land has steps and wind, but sound is out of scope here.
- **The opening flight** starts over the plateau, follows the palm band, crosses the ksar and ends at the minaret in golden light. It takes 54 seconds and
  shows the names of what passes. Any key, click or turn of the wheel ends it at its last view. It plays on the first visit, and again when
  asked for. With reduced motion, or with an address that names a place, a still view takes its place.
- **Between two places** the camera rises over the roofs, so it never goes through a house.
- **Search** finds landmarks by every spelling in the database, in Arabic, French and English letters.
- **The small map** shows the plan of the town, the landmarks, the position, the direction of view and north.
- Everything works with the keyboard, and with touch: a stick on the left side to fly, the right side to look around.

## Quality levels

The limits. What was measured stands in the progress file: on the UHD 630 the base level holds all of them. The high level was never measured on
a dedicated graphics card.

| | Base: integrated graphics, such as UHD 630 | High: dedicated graphics card |
|---|---|---|
| Frame rate at 1920 x 1080 | 60 as the aim, never under 30 | 60 |
| Draw calls | 150 or fewer | 300 or fewer |
| Visible triangles | 800,000 or fewer | 3 million or fewer |
| Shadows | Worked out once far away, real ones up to 180 m around the camera | The same, with four times the points |
| Shade in corners | Worked out once | The same, plus a screen effect |
| Palms near the camera | Full crowns up to 22 m, with leaves up to 70 m | Full crowns up to 55 m, with leaves up to 220 m |
| Fine houses and landmarks | Up to 35 to 75 m | 2.5 times as far |
| Finishing | Tone and colour, light haze. Edges are smoothed lightly while something moves and fully in a still picture | The same, with soft glow and always fully smoothed edges |

- First picture after at most 15 MB. The light is worked out while the opening flight runs, and the flight waits for it before the ksar.
- **Files stay in the browser.** Each address carries a part of the content's hash, so a changed file is loaded again.
- The level is chosen by a short measurement at the start and can be changed by hand. Resolution adapts before anything else, and only while something moves. A still picture has all points of the screen, up to two for each point of the page in each direction. While something moves, the level "base" draws at most 1.25.
- **Small screens** show the minarets from further away, so that their tops and names stand below the bars (`high` in `data/views.json`).
- While something moves, the page draws fewer points when pictures come late, and carefully tries more again when they come in time.
- **What houses hide is not drawn.** For the place of the visitor, the page works out how high the roofs around stand in each direction, and leaves out
  the parts of the town behind them. In a street this is most of the town.
- **Slow work is done beside the page**, in up to four workers, in this order: the first picture, the walls for walking, the houses the visitor
  stands before, the rest of the town, the light. One worker never takes long work, so short work never waits.
- **All programs for the graphics chip are translated before the first picture.** One that is missing stops the picture for a moment later on.
- "Photorealistic" is the aim on both levels, but the high level is where it can be reached.
- If the limits do not hold, zone C gets simpler first. Landmarks never do.

## Licences

| Source | Condition |
|---|---|
| OpenStreetMap, Microsoft outlines | ODbL: credit, and the prepared building, street and position data stays open under the same licence |
| Copernicus heights, Sentinel-2 picture | Free with credit |
| Photographs from Wikimedia Commons | Credit; some need the same licence for changed versions |
| One city tour, `Dg8qZ1Q0070` | Creative Commons with credit. Without faces and number plates |
| **OPVM, atmzab.net, abbassa.wordpress.com, Esri aerial view, the other videos** | **Reference only**: look, measure, never copy into the application |
| New textures, skies and models | CC0 first (ambientCG, Poly Haven). Nothing that costs money without the owner's approval |

Many of the best landmark photographs are reference only. So the panels show the model and a text, and a photograph only where its
licence or its author allows it. A credits page is generated from the records.

## Risks

| Risk | Mitigation |
|---|---|
| A landmark stands on the wrong building | Two-part confidence, the clues in the database, no guess where the place is unknown, a check by local people before publishing |
| The model looks like any desert town | Real outlines, streets and groves; own landmark models; comparison with the panoramas at the end of each phase |
| An uncertain building looks as sure as a documented one | Sign on the model, text in the panel, evidence view |
| An old picture drives a present-day model | Each entry says which state is shown. Lost states are text only |
| The wider city costs too much time or frame rate | Detail follows the landmarks, zone C is drawn in few pieces, budgets measured in every phase |
| Heights are invented | Measured against the minaret in photographs, otherwise from the rule and marked |
| Machine-made outlines are shifted, merged or missing, most of all in the ksar | The streets lead, not the outlines; plots that are filled in are marked; comparison with the official plan; corrections in their own file. The owner or others can map houses in OpenStreetMap, and the scripts then use them |
| Slopes of alleys are wrong, because the height model is coarse | Estimated ground with corrections; the "About" page says so |
| The history rests mostly on one local tradition | The source is named with each fact, and contradictions are shown |
| A picture of another town is used as a reference | Each picture has its location in the index; those of other towns are in their own folder |
| Local people are hurt by a text | Neutral texts with sources, no labels for communities, an address for corrections if the owner wants one |

## Alternatives considered

- **Model everything by hand in Blender**: best control, but not possible for thousands of houses, and every correction of the data
  would mean new work. Possible for single landmarks if code is not good enough.
- **Google's photorealistic 3D tiles or another ready model of the earth**: the terms forbid taking shapes from it, it needs a paid
  key, and it cannot be walked at eye level.
- **A 3D scan from the videos**: they show the main roads from a car, not the ksar.
- **A layout made by rules alone**: fast, and exactly the generic town that the brief forbids.
- **The whole town in full detail**: about ten times the houses of the ksar, with no photographs behind most of them. The detail would
  be invented. Quarters can be improved one by one later.
- **Only the outlines, without filling the gaps**: almost half of the ksar would be empty, and it would not be recognised.
- **Berriane around 1934 or before 1958**: strong old pictures, but the outlines, the streets and most named landmarks are of today.
- **Next.js, like Pr's Land**: useful for its normal pages. This is one page without them, and the brief recommends Vite.
- **Light computed live for every hour of the day**: the brief asks for four presets, and baked light looks better on weak graphics.
- **The aerial view as the texture of the ground**: the licence forbids it, and it is blurred at eye level.

## Out of scope

- Interiors of mosques, schools and houses, in the first version.
- The Imam Malik mosque and the house of the Harazliya as landmarks (decisions 21 and 23).
- Traffic, animals and people that move, apart from the visitor (decision 27).
- Sound, saved visits. Accounts were out of scope too, until 2026-12-26: see [`COMMUNITY_BACKEND.md`](COMMUNITY_BACKEND.md).
- Models of lost buildings, gates, towers and the wall.
- The church of the old postcard, until a second source confirms it.
- The dam of Ballouh and the rock engravings, unless they are located later.
- Correcting OpenStreetMap. The owner may want to report the mosque names there.

## Open questions

None. Answered 2026-12-24: look of the ordinary houses, Imam Malik mosque, Sheikh Amer mosques, lost gates and towers, scope. See decisions
20 to 25.

Facts that are still missing, and that a local person could give, are not design questions. They are in the database, in
[the research](BERRIANE.research.md#still-uncertain), and as questions in [the list for the next version](BERRIANE.next.md).

## Success criteria

- Somebody from Berriane recognises the town from the first aerial view, and finds the old minaret, the souk, the El Feth schools and
  Lalla Sahla without reading a name.
- With the camera at the position of the 2018 panorama, the school, the houses at the eastern edge, the Kaf Hamouda minaret and the edge of the
  grove lie over the photograph, within limits that the plan sets. Other present-day photographs join as soon as their camera is found. The pictures of 1934 and 1885 are compared only for
  the hill and the old minaret, because the houses have changed.
- The streets of the model lie on those of the official plan, and every located landmark stands on its real building. After the shift,
  the houses leave the streets free.
- Every landmark of decisions 15 and 21 to 23 with a known place has its own model; lost gates and towers have a sign. No two mosques and no two minarets share a shape.
- The old minaret convinces from far, from the middle distance and from close by, and cannot be mistaken for Ghardaïa's.
- Every landmark shows its two confidence levels, its uncertain details and its sources. The evidence view covers every building.
- Nothing marked "reference only" is in the published files. A script checks it.
- The base level keeps its limits on the owner's computer, measured on a fixed route.
- Every control works, with the keyboard too, and the automatic tests pass.
