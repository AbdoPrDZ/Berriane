import { useEffect, useRef, useState } from "react";
import { usePage, type Panel } from "../store/page.ts";
import { useWords } from "../store/texts.ts";
import { Icon } from "./icons.tsx";

/**
 * The buttons that open the panels and the map, and the way to the other pages. On a telephone they are a bar at the lower edge, under
 * the thumb, and those that are needed less lie behind "More". See `.tools` in style.css.
 */
export function Tools() {
  const words = useWords();
  const { panel, map, open, close } = usePage();
  const [more, setMore] = useState(false);
  const bar = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!more) return;
    const away = new AbortController();
    const shut = () => setMore(false);
    addEventListener(
      "pointerdown",
      (event) => bar.current?.contains(event.target as Node) || shut(),
      { signal: away.signal },
    );
    addEventListener("keydown", (event) => event.key === "Escape" && shut(), {
      signal: away.signal,
    });
    return () => away.abort();
  }, [more]);

  const opens = (one: Exclude<Panel, object>) => (
    <button
      type="button"
      aria-expanded={panel === one}
      aria-keyshortcuts={one === "places" ? "/" : undefined}
      onClick={() => {
        setMore(false);
        if (panel === one) close();
        else open(one);
      }}
    >
      <Icon name={one} />
      <span>{words[one]}</span>
    </button>
  );
  return (
    <div ref={bar} className="tools bar" role="group" aria-label={words.tools}>
      {opens("places")}
      <button type="button" aria-pressed={map} onClick={() => usePage.setState({ map: !map })}>
        <Icon name="map" />
        <span>{words.map}</span>
      </button>
      {/* Pages of their own. Nothing of them is loaded here. */}
      <a href="../contribute/">
        <Icon name="contribute" />
        <span>{words.contribute}</span>
      </a>
      <button
        type="button"
        className="more-button"
        aria-expanded={more}
        onClick={() => setMore(!more)}
      >
        <Icon name="more" />
        <span>{words.more}</span>
      </button>
      <div className="more" data-open={more}>
        {opens("evidence")}
        {opens("settings")}
        {opens("about")}
        <a href="../account/">
          <Icon name="account" />
          <span>{words.account}</span>
        </a>
        <a href="../">
          <Icon name="home" />
          <span>{words.home}</span>
        </a>
      </div>
    </div>
  );
}
