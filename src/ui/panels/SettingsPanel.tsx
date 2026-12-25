import { isCalm, MOUSE, useSettings, type Level } from "../../store/settings.ts";
import { LANGUAGES, type Language } from "../../store/languages.ts";
import { useWords } from "../../store/texts.ts";
import { useView } from "../../store/view.ts";
import { LightPicker } from "../LightPicker.tsx";
import { Title } from "./SidePanel.tsx";

export function SettingsPanel() {
  const words = useWords();
  const { language, names, ownEyes, mouse, change } = useSettings();
  const { level, levelChosen, setLevel } = useSettings();
  // Asked for here, so a change is seen at once.
  useSettings((settings) => settings.calm);
  const see = useView((view) => view.see);
  const LEVELS: [Level | undefined, string][] = [
    [undefined, words.qualityAuto],
    ["base", words.qualityBase],
    ["high", words.qualityHigh],
  ];
  return (
    <>
      <Title>{words.settings}</Title>
      <fieldset className="choice">
        <legend>{words.language}</legend>
        {(Object.keys(LANGUAGES) as Language[]).map((one) => (
          <label key={one}>
            <input
              type="radio"
              name="language"
              checked={one === language}
              onChange={() => change({ language: one })}
            />
            <span lang={one}>{LANGUAGES[one]}</span>
          </label>
        ))}
      </fieldset>
      <LightPicker className="choice" />
      <fieldset className="choice">
        <legend>{words.quality}</legend>
        {LEVELS.map(([one, name]) => (
          <label key={name}>
            <input
              type="radio"
              name="quality"
              checked={levelChosen ? level === one : one === undefined}
              onChange={() => setLevel(one ?? level, one !== undefined)}
            />
            <span>{name}</span>
          </label>
        ))}
      </fieldset>
      <label className="switch">
        <input
          type="checkbox"
          role="switch"
          checked={names}
          onChange={() => change({ names: !names })}
        />
        {words.names}
      </label>
      <label className="switch">
        <input type="checkbox" role="switch" checked={ownEyes} onChange={() => see(!ownEyes)} />
        {words.eyesFirst}
      </label>
      <label className="switch">
        <input
          type="checkbox"
          role="switch"
          checked={isCalm()}
          aria-describedby="calm-note"
          onChange={() => change({ calm: !isCalm() })}
        />
        {words.calm}
      </label>
      <p id="calm-note" className="note">
        {words.calmNote}
      </p>
      <label className="slider">
        {words.mouseSpeed}
        <input
          type="range"
          min={MOUSE[0]}
          max={MOUSE[1]}
          step={0.05}
          value={mouse}
          onChange={(event) => change({ mouse: Number(event.target.value) })}
        />
      </label>
    </>
  );
}
