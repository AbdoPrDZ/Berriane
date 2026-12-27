import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
import { usePage, type Panel } from "../../store/page.ts";
import { useWords } from "../../store/texts.ts";
import { Icon } from "../icons.tsx";
import { About } from "./About.tsx";
import { Evidence } from "./Evidence.tsx";
import { LandmarkPanel } from "./LandmarkPanel.tsx";
import { Places } from "./Places.tsx";
import { SettingsPanel } from "./SettingsPanel.tsx";

/** The panel at the side. The town beside it can still be moved. */
export function SidePanel() {
  const panel = usePage((page) => page.panel);
  /** What had the keyboard before the first panel was opened. */
  const before = useRef<Element>(null);
  const isOpen = panel !== undefined;

  // Before the panel takes the keyboard.
  useLayoutEffect(() => {
    if (isOpen) before.current = document.activeElement;
  }, [isOpen]);
  useEffect(() => {
    if (!isOpen) return;
    const away = new AbortController();
    addEventListener(
      "keydown",
      (event) => {
        if (event.key !== "Escape" || event.defaultPrevented) return;
        // The controls of the picture have their own use for it.
        event.preventDefault();
        event.stopPropagation();
        usePage.getState().close();
      },
      { signal: away.signal, capture: true },
    );
    return () => {
      away.abort();
      if (before.current instanceof HTMLElement && before.current.isConnected)
        before.current.focus({ preventScroll: true });
    };
  }, [isOpen]);

  if (panel === undefined) return null;
  // A new panel begins at its top, and takes the keyboard.
  return (
    <Frame key={typeof panel === "object" ? panel.landmark : panel}>
      <Content panel={panel} />
    </Frame>
  );
}

function Content({ panel }: { panel: Panel }) {
  if (typeof panel === "object") return <LandmarkPanel id={panel.landmark} />;
  if (panel === "places") return <Places />;
  if (panel === "evidence") return <Evidence />;
  if (panel === "settings") return <SettingsPanel />;
  return <About />;
}

function Frame({ children }: { children: ReactNode }) {
  const words = useWords();
  const close = usePage((page) => page.close);
  const frame = useRef<HTMLElement>(null);
  useEffect(() => {
    const find = (what: string) => frame.current!.querySelector<HTMLElement>(what);
    // On a touch screen a field would bring up the keyboard, over half of the panel.
    const field = matchMedia("(pointer: coarse)").matches ? undefined : find("input[data-first]");
    (field ?? find("[data-first]"))?.focus({ preventScroll: true });
  }, []);
  return (
    <section ref={frame} className="panel" aria-labelledby="panel-title">
      <button type="button" className="close" aria-label={words.close} onClick={close}>
        <Icon name="close" />
      </button>
      <div className="panel-text">{children}</div>
    </section>
  );
}

/** The title of a panel. A screen reader begins with it. */
export function Title({ children }: { children: ReactNode }) {
  return (
    <h2 id="panel-title" tabIndex={-1} data-first>
      {children}
    </h2>
  );
}
