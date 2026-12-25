import { endingIn, type Opening } from "../camera/opening.ts";
import { besidePanel, lowered, type Free, type Orbit } from "../camera/orbit.ts";
import { landmarkOf, usePage } from "./page.ts";
import { useView } from "./view.ts";

/** The room that the panel takes, in rem and as a share of the height. src/style.css has the same numbers. */
const PANEL = { wide: 25.9, high: 34, share: 0.56 };
/** The bars at the top of a small screen and the name under them, in rem. Without a panel the hint is there, too. */
const BARS = { beside: 12.5, alone: 15.5 };
export const SMALL = "(max-width: 46rem)";

/** What the panel leaves free of the picture. */
function free(): Free {
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
  const half = innerHeight / 2;
  if (matchMedia(SMALL).matches) {
    const sheet = Math.min(PANEL.high * rem, PANEL.share * innerHeight);
    const [top, bottom] = [BARS.beside * rem, innerHeight - sheet];
    return { right: 0, up: 1 - (top + bottom) / 2 / half, room: (bottom - top) / innerHeight };
  }
  const side = document.documentElement.dir === "rtl" ? 1 : -1;
  return { right: (side * PANEL.wide * rem) / 2 / half, up: 0, room: 0.7 };
}

/** The same view, but what it shows is not behind the bars of a small screen. */
export function belowBars(view: Orbit & { high?: number | undefined }): Orbit {
  if (view.high === undefined || !matchMedia(SMALL).matches) return view;
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
  // Lower than this is not needed: the hint is not shown where the screen is that low.
  return lowered(view, Math.max(0.2, 1 - (2 * BARS.alone * rem) / innerHeight), view.high);
}

/** The opening flight for this screen. */
export function flightHere(opening: Opening): Opening {
  const { land } = usePage.getState();
  const end = belowBars(opening.end);
  return land && end !== opening.end
    ? endingIn(opening, end, (x, z) => land.ground.at(x, z))
    : opening;
}

/** Opens the panel of a landmark and flies there. */
export function select(id: string | undefined) {
  const { facts, open } = usePage.getState();
  const one = landmarkOf(facts, id);
  if (!one) return;
  open({ landmark: one.id });
  if (one.above) useView.getState().show(besidePanel(one.above, free(), one.high));
}

/** Goes there on foot. */
export function goTo(id: string) {
  const one = landmarkOf(usePage.getState().facts, id);
  if (one?.before) useView.getState().stand(one.before);
}
