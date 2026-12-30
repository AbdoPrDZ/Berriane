import { lazy, Suspense, useEffect, useState, type ReactNode } from "react";
import { forgetOldFiles, loadFacts, loadViews } from "./data/load.ts";
import { usePage } from "./store/page.ts";
import { useSettings } from "./store/settings.ts";
import { speak, useTexts } from "./store/texts.ts";
import { useView } from "./store/view.ts";
import { begin } from "./ui/begin.ts";
import { Catch } from "./ui/Catch.tsx";
import { GivenMarks, Preview } from "./ui/Given.tsx";
import { LightPicker } from "./ui/LightPicker.tsx";
import { Message } from "./ui/Message.tsx";
import { ModePicker } from "./ui/ModePicker.tsx";
import { Marks, Names } from "./ui/Names.tsx";
import { Nearby } from "./ui/Nearby.tsx";
import { Opening } from "./ui/Opening.tsx";
import { SidePanel } from "./ui/panels/SidePanel.tsx";
import { ShowButtons } from "./ui/ShowButtons.tsx";
import { Tools } from "./ui/Tools.tsx";
import { TouchFly } from "./ui/TouchFly.tsx";
import { TownMap } from "./ui/TownMap.tsx";
import { hasWebGL2 } from "./ui/webgl.ts";

// Everything with Three.js in it. A browser that cannot draw it never loads it.
const World = lazy(() => import("./world/World.tsx"));

export function App() {
  const [canDraw] = useState(hasWebGL2);
  const [drawn, setDrawn] = useState(false);

  if (!canDraw) {
    return (
      <Uncovered>
        <Message about="no-webgl" />
      </Uncovered>
    );
  }
  return (
    <Catch
      instead={
        <Uncovered>
          <Message about="failed" />
        </Uncovered>
      }
    >
      <main>
        <Suspense>
          <World onDrawn={() => setDrawn(true)} />
        </Suspense>
        {bare ? drawn && <Uncovered /> : <Page ready={drawn} />}
      </main>
    </Catch>
  );
}

/** `?bare` in the address shows the picture alone, for comparing it with photographs. */
const bare = new URLSearchParams(location.search).has("bare");

/** Everything around the picture. It comes when the picture and the texts are there. */
function Page({ ready }: { ready: boolean }) {
  const language = useSettings((settings) => settings.language);
  const hasTexts = useTexts(({ texts }) => texts !== undefined);
  const map = usePage((page) => page.map);
  const hasViews = usePage((page) => page.views !== undefined);
  const isOpening = useView((view) => view.opening);
  const [begun, setBegun] = useState(false);
  // The left thumb flies where the map would be.
  const hasThumb = useView((view) => view.touch && view.mode === "fly");
  // The small screen belongs to the street, until somebody asks for the buttons.
  const [shown, setShown] = useState(false);
  const [failed, setFailed] = useState<Error>();

  useEffect(() => {
    speak(language).catch((error: unknown) => {
      // In another language than the chosen one it can still be read.
      if (useTexts.getState().texts) console.warn(error);
      else setFailed(error instanceof Error ? error : new Error(String(error)));
    });
  }, [language]);
  useEffect(() => {
    // Without the landmarks the town can still be seen.
    loadFacts().then(
      (facts) => usePage.setState({ facts }),
      (error: unknown) => console.warn(error),
    );
    // Without the views there is no opening flight.
    loadViews().then(
      (views) => usePage.setState({ views }),
      (error: unknown) => {
        console.warn(error);
        usePage.setState({ views: null });
      },
    );
    const press = (event: KeyboardEvent) => {
      if (event.key !== "/" || event.target instanceof HTMLInputElement) return;
      event.preventDefault();
      usePage.getState().open("places");
    };
    addEventListener("keydown", press);
    return () => removeEventListener("keydown", press);
  }, []);

  useEffect(() => {
    if (!ready || !hasTexts || !hasViews) return;
    void begin().then(() => {
      setBegun(true);
      forgetOldFiles().catch((error: unknown) => console.warn(error));
    });
  }, [ready, hasTexts, hasViews]);

  if (failed) throw failed;
  if (!begun) return null;
  if (isOpening)
    return (
      <Uncovered>
        <Opening />
      </Uncovered>
    );
  return (
    <Uncovered>
      <div className="top" data-quiet={hasThumb && !shown}>
        <ModePicker />
        <Tools />
        {hasThumb && <ShowButtons shown={shown} onChange={setShown} />}
      </div>
      <SidePanel />
      <Names />
      <Marks />
      <GivenMarks />
      <div className="low">
        {map && !hasThumb && <TownMap />}
        <LightPicker className="lights" />
      </div>
      <Nearby />
      <TouchFly />
      <Preview />
    </Uncovered>
  );
}

/** Takes the loading picture of index.html away. */
function Uncovered({ children }: { children?: ReactNode }) {
  useEffect(() => {
    document.getElementById("cover")!.hidden = true;
  }, []);
  return children;
}
