// What a visitor sees first: the opening flight, the view it ends in, or what the address asks for.

import { progress, soon } from "../store/progress.ts";
import { usePage } from "../store/page.ts";
import { belowBars, flightHere } from "../store/select.ts";
import { isCalm, useSettings } from "../store/settings.ts";
import { useView } from "../store/view.ts";

const hasAddress = () => location.hash.length > 1;

/** Chooses the first view. When this is done, the page can be shown. */
export async function begin() {
  const { views } = usePage.getState();
  // An address says itself what is to be seen.
  if (hasAddress() || !views) return;
  const { flown, change } = useSettings.getState();
  const flies = !flown && !isCalm();
  if (!flies) useView.getState().show(belowBars(views.opening.end), true);
  // Nobody should see how the houses appear one after the other, or how the page measures.
  await soon(Promise.all([progress.town.happened, flies && progress.speed.happened]));
  if (!flies || hasAddress()) return;
  change({ flown: true });
  useView.getState().play(flightHere(views.opening));
}
