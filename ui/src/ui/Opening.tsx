import { useEffect, useState } from "react";
import { landmarkOf, usePage } from "../store/page.ts";
import { useTexts, useWords } from "../store/texts.ts";
import { useView } from "../store/view.ts";

/** Keys that do nothing by themselves, and the one that leads to the button. */
const QUIET = ["Tab", "Shift", "Control", "Alt", "Meta", "AltGraph", "CapsLock"];

/** What stands over the opening flight: the name of what is seen, and a way out. Any key, click or touch ends it, too. */
export function Opening() {
  const words = useWords();
  const language = useTexts((texts) => texts.language!);
  const { passing, skip } = useView();
  const facts = usePage((page) => page.facts);
  const name = landmarkOf(facts, passing)?.name[language];
  /** It is still there while it fades. */
  const [last, setLast] = useState(name);
  if (name && name !== last) setLast(name);

  useEffect(() => {
    const away = new AbortController();
    const how = { signal: away.signal, capture: true };
    const end = (event: Event) => {
      useView.getState().skip();
      event.stopPropagation();
    };
    addEventListener(
      "keydown",
      (event) => {
        if (event.ctrlKey || event.altKey || event.metaKey) return;
        // For somebody who flies, the shift key means more speed.
        if (QUIET.includes(event.key)) event.stopPropagation();
        // The slash still opens the search.
        else if (event.key === "/") useView.getState().skip();
        else {
          event.preventDefault();
          end(event);
        }
      },
      how,
    );
    addEventListener(
      "pointerdown",
      (event) => {
        // The button does the same when it is let go.
        if (!(event.target instanceof HTMLButtonElement)) end(event);
      },
      how,
    );
    addEventListener("wheel", end, how);
    return () => away.abort();
  }, []);

  return (
    <div className="opening">
      <button type="button" className="skip" onClick={skip}>
        {words.skip}
      </button>
      <p className="passing" data-shown={name !== undefined}>
        {last}
      </p>
    </div>
  );
}
