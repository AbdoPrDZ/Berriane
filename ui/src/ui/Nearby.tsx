import { useEffect, useState } from "react";
import { watch, where } from "../camera/where.ts";
import { inside, nearestOn, type Point } from "../core/shapes.ts";
import type { Landmark } from "../data/schemas.ts";
import { chosenIn, usePage } from "../store/page.ts";
import { useTexts, useWords } from "../store/texts.ts";
import { useView } from "../store/view.ts";
import { Icon } from "./icons.tsx";

/** Metres to a landmark that count as standing before it. */
const NEAR = 16;
/** Milliseconds between two looks around. */
const PAUSE = 250;

/** The name of the landmark that a visitor stands before. */
export function Nearby() {
  const words = useWords();
  const language = useTexts((texts) => texts.language!);
  const { facts, panel, open } = usePage();
  const isInside = useView((view) => view.mode === "walk");
  const [near, setNear] = useState<Landmark>();

  useEffect(() => {
    if (!facts || !isInside) return;
    let last = -Infinity;
    let later: ReturnType<typeof setTimeout>;
    const look = () => {
      last = performance.now();
      setNear(nearestOf(facts.landmarks, [where.x, where.z]));
    };
    const stop = watch(() => {
      clearTimeout(later);
      if (performance.now() - last > PAUSE) look();
      else later = setTimeout(look, PAUSE);
    });
    return () => {
      clearTimeout(later);
      stop();
    };
  }, [facts, isInside]);

  const seen = isInside && near && near.id !== chosenIn(panel) ? near : undefined;
  useEffect(() => {
    if (!seen) return;
    const press = (event: KeyboardEvent) => {
      const { target } = event;
      if (event.code !== "KeyI" || event.repeat || event.ctrlKey || event.metaKey || event.altKey)
        return;
      if (target instanceof HTMLInputElement) return;
      open({ landmark: seen.id });
    };
    addEventListener("keydown", press);
    return () => removeEventListener("keydown", press);
  }, [seen, open]);

  if (!seen) return null;
  return (
    <button
      type="button"
      className="nearby"
      aria-keyshortcuts="i"
      onClick={() => open({ landmark: seen.id })}
    >
      <Icon name="about" />
      <span>
        <b>{seen.name[language]}</b>
        {words.nearby} <kbd>I</kbd>
      </span>
    </button>
  );
}

function nearestOf(landmarks: readonly Landmark[], at: Point): Landmark | undefined {
  let [best, least]: [Landmark | undefined, number] = [undefined, NEAR];
  for (const one of landmarks)
    for (const ring of one.ground) {
      const far = inside(at, ring)
        ? 0
        : Math.min(...ring.map((p, i) => nearestOn(at, p, ring[(i + 1) % ring.length]!).far));
      // Of two that are equally near, the smaller one is meant: the minaret and not its mosque.
      if (far < least - 0.5) [best, least] = [one, far];
    }
  return best;
}
