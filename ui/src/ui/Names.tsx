import { useEffect, useRef } from "react";
import type { Landmark } from "../data/schemas.ts";
import { chosenIn, landmarkOf, usePage } from "../store/page.ts";
import { hang, hanging } from "../store/pins.ts";
import { select } from "../store/select.ts";
import { useSettings } from "../store/settings.ts";
import { useTexts, useWords } from "../store/texts.ts";
import { useView } from "../store/view.ts";

/** Where two names would cover each other, the kind that stands first here stays. */
const RANKS = [
  "old town",
  "minaret",
  "market square",
  "mosque",
  "school",
  "shrine",
  "palm grove",
  "public building",
  "cemetery",
  "wadi",
  "community house",
  "defence",
  "gate, lost",
  "historic house",
  "street",
];
/** Metres between a landmark and its name. */
const ABOVE = 1.5;

/** The names of the landmarks over the town. Each one opens its panel. */
export function Names() {
  const words = useWords();
  const { facts, panel } = usePage();
  const wanted = useSettings((settings) => settings.names);
  // Somebody in the streets would see the names through the walls.
  const isOutside = useView((view) => view.mode !== "walk");
  const chosen = chosenIn(panel);
  if (!facts || !isOutside) return null;
  return (
    <div
      className="names"
      role="group"
      aria-label={words.places}
      // A name under the mouse must not stop the wheel.
      onWheel={({ nativeEvent }) =>
        hanging.picture?.dispatchEvent(new WheelEvent("wheel", nativeEvent))
      }
    >
      {facts.landmarks.map((one) =>
        one.at && (wanted || one.id === chosen) ? (
          <Name key={one.id} one={one} chosen={one.id === chosen} />
        ) : null,
      )}
    </div>
  );
}

function Name({ one, chosen }: { one: Landmark; chosen: boolean }) {
  const language = useTexts((texts) => texts.language!);
  const element = useRef<HTMLButtonElement>(null);
  const { at, category, id } = one;
  useEffect(() => {
    const [x, y, z] = at!;
    const rank = chosen ? -1 : (RANKS.indexOf(category) + 99) % 99;
    return hang({ element: element.current!, at: [x, y + ABOVE, z], rank });
  }, [at, category, chosen, language]);
  return (
    <button
      ref={element}
      type="button"
      className="name-pin"
      aria-current={chosen || undefined}
      onClick={() => select(id)}
    >
      {one.name[language]}
    </button>
  );
}

/** Numbers on the parts of the chosen landmark that are not certain. */
export function Marks() {
  const words = useWords();
  const { facts, panel, doubt } = usePage();
  const one = landmarkOf(facts, chosenIn(panel));
  return one?.marks.map((mark, i) => (
    <MarkPin
      key={`${one.id} ${i}`}
      {...mark}
      title={words.markHere}
      pressed={doubt === mark.about}
    />
  ));
}

interface MarkProps {
  at: Landmark["marks"][number]["at"];
  about: number;
  title: string;
  pressed: boolean;
}

function MarkPin({ at, about, title, pressed }: MarkProps) {
  const element = useRef<HTMLButtonElement>(null);
  useEffect(() => hang({ element: element.current!, at, rank: -2 }), [at]);
  return (
    <button
      ref={element}
      type="button"
      className="mark-pin"
      aria-label={`${title}: ${about + 1}`}
      title={title}
      aria-pressed={pressed}
      onClick={() => usePage.setState({ doubt: about })}
    >
      {about + 1}
    </button>
  );
}
