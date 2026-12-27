import { useState } from "react";
import type { Mode } from "../camera/move.ts";
import { useTexts, useWords, type Texts } from "../store/texts.ts";
import { useView } from "../store/view.ts";
import { Icon } from "./icons.tsx";

const MODES: Mode[] = ["overview", "walk", "fly"];
type Word = keyof Texts["ui"];
const KEYS = { overview: "keysOverview", walk: "keysWalk", fly: "keysFly" } satisfies Record<
  Mode,
  Word
>;
const FINGERS = {
  overview: "fingersOverview",
  walk: "fingersWalk",
  fly: "fingersFly",
} satisfies Record<Mode, Word>;

/** The three ways to move through the town. */
export function ModePicker() {
  const words = useWords();
  const { mode, canWalk, noWalls, again, enter, looks, ownEyes, see, touch } = useView();
  /** On a telephone the words about moving go away by themselves, and do not come back. */
  const [read, setRead] = useState<Mode[]>([]);
  const mouse =
    mode === "overview" || touch ? "" : `. ${looks ? words.mouseTaken : words.mouseFree}`;
  return (
    <div className="modes">
      <div className="bar" role="group" aria-label={words.move}>
        {MODES.map((one) => (
          <button
            key={one}
            type="button"
            aria-pressed={one === mode}
            disabled={!canWalk && one !== "overview"}
            onClick={() => enter(one)}
          >
            <Icon name={one} />
            <span>{words[one]}</span>
          </button>
        ))}
        {mode === "walk" && (
          <button
            type="button"
            className="eyes"
            aria-pressed={ownEyes}
            aria-keyshortcuts="v"
            onClick={() => see(!ownEyes)}
          >
            <Icon name="eyes" />
            <span>{words.ownEyes}</span>
          </button>
        )}
      </div>
      {noWalls ? (
        <p className="hint" role="alert">
          {words.noWalls}{" "}
          <button type="button" onClick={again}>
            {words.tryAgain}
          </button>
        </p>
      ) : read.includes(mode) ? null : (
        <p
          className="hint"
          key={mode + String(canWalk) + String(useTexts.getState().language)}
          onAnimationEnd={() => setRead([...read, mode])}
        >
          {canWalk ? words[(touch ? FINGERS : KEYS)[mode]] + mouse : words.walkSoon}
        </p>
      )}
    </div>
  );
}
