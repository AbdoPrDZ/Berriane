import { StrictMode, useEffect, useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { ask } from "../data/server.ts";
import { whoAmI } from "../store/account.ts";
import { isCalm, useSettings } from "../store/settings.ts";
import { speak, useTexts } from "../store/texts.ts";
import { Catch } from "../ui/Catch.tsx";
import { Message } from "../ui/Message.tsx";
import { Layout } from "./Layout.tsx";
import { begin } from "./router.tsx";
import "./site.css";

/** Waits for the texts. The language is the one that was chosen in the town. */
function Spoken({ children }: { children: ReactNode }) {
  const language = useSettings((settings) => settings.language);
  const hasTexts = useTexts(({ texts }) => texts !== undefined);
  const [failed, setFailed] = useState<Error>();
  useEffect(() => {
    const broke = (error: unknown) => {
      if (useTexts.getState().texts) console.warn(error);
      else setFailed(error instanceof Error ? error : new Error(String(error)));
    };
    speak(language).catch(broke);
  }, [language]);
  if (failed) throw failed;
  return hasTexts && children;
}

/** Once for each browser and day. Only the number is kept, see server/public.ts. */
function countVisit() {
  const today = new Date().toISOString().slice(0, 10);
  try {
    if (localStorage.getItem("berriane-visit") === today) return;
    localStorage.setItem("berriane-visit", today);
  } catch {
    // Without storage every page would count.
    return;
  }
  // Without the server nothing is counted, and nobody has to know.
  ask("POST", "visit").catch(() => {});
}

/** Milliseconds from the opening of the page until the sign is woven. */
const WOVEN = 2300;

/** Takes the sign of splash.html away: when it is woven on the first visit, and at once later in the same window. */
function uncover() {
  let isFirst = false;
  try {
    isFirst = !sessionStorage.getItem("berriane-seen");
    sessionStorage.setItem("berriane-seen", "yes");
  } catch {
    // Without storage it is never the first time, rather than always.
  }
  const wait = isFirst && !isCalm() ? Math.max(0, WOVEN - performance.now()) : 0;
  setTimeout(() => (document.getElementById("cover")!.hidden = true), wait);
}

function start() {
  countVisit();
  void whoAmI();
  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <Catch instead={<Message about="page" />}>
        <Spoken>
          <Layout />
        </Spoken>
      </Catch>
    </StrictMode>,
  );
  begin().then(uncover, () => {
    uncover();
    createRoot(document.body.appendChild(document.createElement("div"))).render(
      <Message about="page" />,
    );
  });
}

// The development server gives this page for every address it does not know. The build leaves the other pages out.
if (import.meta.env.DEV && location.pathname.startsWith("/dev")) void import("../dev/start.tsx");
else start();
