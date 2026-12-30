# Architecture

## From the start to the first picture

1. `ui/town/index.html` shows the sign (`#cover`). It is `ui/splash.html`, which `ui/vite.config.ts` puts into both HTML files. The site shows it whole only on
   the first visit in a window (`ui/src/site/main.tsx`). `App.tsx` checks WebGL 2 and loads `world/World.tsx` later, with everything that uses
   Three.js.
2. `World` loads the ground and the streets, then mounts the parts: land, houses, quarters, grove, landmarks, signs, sky, light, camera.
3. The heavy work is done by up to four **workers** (`ui/src/data/background.ts` hands out jobs, `ui/src/data/worker.ts` does them). The order of urgency is
   in `TURNS`: first picture, walls for the drone, houses near the visitor, the rest, the light. Results are typed arrays.
4. `ui/begin.ts` starts the opening flight or the first view. `document.documentElement.dataset.quiet` says "yes" when no work is left.
   Tests, `shot.ts` and `measure.ts` wait for it.

The shade of the town arrives a few seconds after the first picture. This is on purpose.

## Layers

- `ui/src/core/`: calculations without React, Three.js or browser. Pages, workers, scripts and tests share them. ESLint forbids other imports.
- `ui/src/world/shapes/`: walls, doors, roofs as triangles, also without Three.js. `Builder` collects them, `Solid` is the result.
- `ui/src/world/landmarks/<id>.ts`: one module for each landmark. It gets ground, sites and houses, and returns a `Model`: `draw`, `barriers`,
  `floors`, `boards`, `marks` (uncertain parts), `views`. `registry.ts` connects it to its id in the database.
- `ui/src/world/**/*.tsx`: the thin part that puts results into Three.js.
- `ui/src/camera/move.ts` (`Mover`) holds how the visitor moves, without React. `Rig.tsx` connects it to the page and puts its functions into the
  store `useView`. `ui/src/player/` is the drone. There are two modes, `overview` and `fly`, and `fly` is the drone. `#walk=` in an address is an old name of `#fly=`.
  `player.ts` holds its flight, `follow.ts` the view behind it, and `gear.ts` its three speeds. It keeps its height over the ground by itself.
- `ui/src/store/`: Zustand. `settings` is kept in the browser, `page` is what is open, `view` is the camera, `texts` the language, `progress` is
  outside of React.
- `ui/src/ui/`: panels, map, names. It never touches Three.js. Names over the town are HTML, moved by `world/Pins.tsx`.
- `ui/src/dev/`: helper pages, only under `npm run dev`.

## Drawing

- `frameloop="demand"`: nothing is drawn while nothing changes. Whoever changes something calls `invalidate`.
- **One light for everything.** All materials are own shader programs that include `materials/light.ts`. A new material must do the same, or
  it stands in another light than the town.
- **Shade comes in three layers**: the shade height of three zones, worked out by the workers for each kind of light (`lighting/zones.ts`); a real shadow
  map near the visitor, drawn again only when they have moved on (`NearShade.tsx`); the visitor's own shadow, drawn every time into a part of it.
- `world/order.ts` sets the drawing order by hand, near things first.
- `world/hidden.ts` and `core/horizon.ts` leave out what houses hide.
- `world/finish/`: the last step. "base" smooths edges cheaply while something moves and fully in a still picture; "high" adds shade in corners and glow
  (`rich.ts`). `world/sharpness.ts` draws fewer points while something moves and pictures come late.
  `world/Pace.tsx` lets a dense screen have all its points only once the camera stands still.
- `finish/programs.ts` holds one invisible sample of every material that appears later, so its program is translated at the start.

## Published models

Models that people gave and an auditor published are no part of the build. `ui/src/world/given/` puts them in while the page runs:

- `places.ts` (in a worker) finds the houses of each model and draws it. It also closes the walls that the neighbours had left out.
- `choose.ts` says which are drawn and how finely, and keeps them under a common limit of triangles. Far away stands the ordinary house.
- `replaced.ts` hides single houses in shapes that many houses share. `Solid.parts` says where each house begins, `cut` turns its triangles into points
  and back. Whoever draws houses in a new way has to call `Builder.begin` and `cut`, or two buildings stand in one place. `fences` does the same for
  the walls that stop a visitor.
- `GivenBuildings.tsx` loads them and makes one drawing of all. An ordinary house goes only in the moment when its model is there.
- `/town/?preview=<contribution>` shows one that is not published. Only an auditor or administrator gets it.
- Houses are counted through the ksar first, then outside (`houses.length + i`).

## Limits

The page has to run on integrated graphics (Intel UHD 630): the table "Quality levels" in the blueprint. `npm run measure` compares with it.
If a limit does not hold, the ordinary town gets simpler, never a landmark.
