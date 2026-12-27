import { useId } from "react";
import { PRESETS } from "../core/sun.ts";
import { useSettings } from "../store/settings.ts";
import { useWords } from "../store/texts.ts";

/** The four lights of the day. */
export function LightPicker({ className }: { className: string }) {
  const words = useWords();
  const { preset, change } = useSettings();
  const name = useId();
  return (
    <fieldset className={className}>
      <legend>{words.light}</legend>
      {PRESETS.map((one) => (
        <label key={one}>
          <input
            type="radio"
            name={name}
            checked={one === preset}
            onChange={() => change({ preset: one })}
          />
          <span>{words[one]}</span>
        </label>
      ))}
    </fieldset>
  );
}
