# Conventions

## Code

- TypeScript with endings in imports (`./place.ts`). Node runs scripts without a compiler, so only types that can be erased: no `enum`, no
  constructor properties.
- Small functions with plain names, `Point` as `[x, z]`, angles in radians inside the code and in degrees in addresses and data.
- Comments say why, in short plain sentences.
- Modules that unit tests import must not import `ui/src/data/load.ts` or a store: they need the browser and the build.
- No new package without asking the owner. What the page needs is small enough to write.
- Random looks come from `core/chance.ts` with a seed from the place, so everything looks the same on every visit.

## Texts

- Short, neutral sentences with a source. Arabic, French and English are changed together.
- The words "sure", "probable", "unknown" have the exact meanings of the table "Evidence" in the blueprint.

## Traps

- **Shaders:** do not use `flat` inputs and outputs. The first materials had them, and they were taken out when drawing was made faster. A value that
  every corner shares is passed on as a normal one.
- **A new material or a new kind of mesh** also needs its sample in `finish/programs.ts`. Otherwise the picture stops for a moment when it first
  comes into view. A browser test counts this.
- **Landmarks and hiding:** what is taller than its `top` in the data may be left out as hidden.
- **Views beside a panel** go through `besidePanel` (`camera/orbit.ts`). The eye must not move aside, or houses hide small places.
- **Houses enclosed by others** have no street. They still count as walls.
- **Vite** sometimes keeps an old copy of a file that a script changed. Save the file again.
- **Browser tests look at `dist/`**, not at the code. Without a new build they test the old page.
- **On a slow computer** the town needs longer than the 30 s of a browser test: `--workers=1 --timeout=120000`.
  Some tests still fail there because of limits of their own: those that wait 40 s for `data-quiet`, and "the first visit begins with the sign".
- **A clicked button** keeps the keyboard, and with it the space bar and the arrows. `camera/controls.ts` gives them back to the picture after a click
  with the mouse, but not after one with the keyboard, and not inside `.panel`.
- **Browser tests and `measure`** use the same build and graphics chip. Never run them at the same time.
- In `#walk=` and `#orbit=` addresses `tilt` is positive downwards.
- Pictures of other M'zab towns circulate as Berriane. `images/other-towns/` holds those that were found.
