import { usePage, type Panel } from "../store/page.ts";
import { useWords } from "../store/texts.ts";
import { Icon } from "./icons.tsx";

/** The buttons that open the panels and the map. */
export function Tools() {
  const words = useWords();
  const { panel, map, open, close } = usePage();
  const opens = (one: Exclude<Panel, object>) => (
    <button
      type="button"
      aria-expanded={panel === one}
      aria-keyshortcuts={one === "places" ? "/" : undefined}
      onClick={() => (panel === one ? close() : open(one))}
    >
      <Icon name={one} />
      <span>{words[one]}</span>
    </button>
  );
  return (
    <div className="tools bar" role="group" aria-label={words.tools}>
      {opens("places")}
      <button type="button" aria-pressed={map} onClick={() => usePage.setState({ map: !map })}>
        <Icon name="map" />
        <span>{words.map}</span>
      </button>
      {opens("evidence")}
      {opens("settings")}
      {opens("about")}
      {/* A page of its own. Nothing of it is loaded here. */}
      <a href="account/">
        <Icon name="account" />
        <span>{words.account}</span>
      </a>
    </div>
  );
}
