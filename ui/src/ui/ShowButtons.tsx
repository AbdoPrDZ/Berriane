import { useEffect } from "react";
import { useWords } from "../store/texts.ts";
import { Icon } from "./icons.tsx";

/** While somebody goes through the streets on a touch screen, this is the only button. It brings the others back. */
export function ShowButtons({
  shown,
  onChange,
}: {
  shown: boolean;
  onChange: (shown: boolean) => void;
}) {
  const words = useWords();
  // The next flight begins without them again.
  useEffect(() => () => onChange(false), [onChange]);
  return (
    <button
      type="button"
      className="show-buttons"
      aria-expanded={shown}
      aria-label={shown ? words.hideButtons : words.showButtons}
      onClick={() => onChange(!shown)}
    >
      <Icon name={shown ? "close" : "menu"} />
    </button>
  );
}
