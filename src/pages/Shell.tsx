import { StrictMode, useEffect, useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { LANGUAGES, type Language } from "../store/languages.ts";
import { useSettings } from "../store/settings.ts";
import { speak, useTexts, useWords } from "../store/texts.ts";
import { Catch } from "../ui/Catch.tsx";
import { Message } from "../ui/Message.tsx";
import "../base.css";
import "./pages.css";

/** Begins one of the pages that stand beside the town. They load nothing of it. */
export function begin(page: ReactNode) {
  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <Catch instead={<Message about="page" />}>
        <Spoken>{page}</Spoken>
      </Catch>
    </StrictMode>,
  );
}

/** Waits for the texts. The language is the one that was chosen in the town. */
function Spoken({ children }: { children: ReactNode }) {
  const language = useSettings((settings) => settings.language);
  const hasTexts = useTexts(({ texts }) => texts !== undefined);
  const [failed, setFailed] = useState<Error>();
  useEffect(() => {
    speak(language).catch((error: unknown) => {
      if (useTexts.getState().texts) console.warn(error);
      else setFailed(error instanceof Error ? error : new Error(String(error)));
    });
  }, [language]);
  if (failed) throw failed;
  return hasTexts && children;
}

/** The bar at the top: back to the town, and the language. */
export function Top({ children }: { children?: ReactNode }) {
  const { town, language: label } = useWords();
  const { language, change } = useSettings();
  return (
    <header className="page-top">
      <a className="home" href="../">
        {town}
      </a>
      {children}
      <div className="languages" role="group" aria-label={label}>
        {(Object.keys(LANGUAGES) as Language[]).map((one) => (
          <button
            key={one}
            type="button"
            lang={one}
            aria-pressed={one === language}
            onClick={() => change({ language: one })}
          >
            {LANGUAGES[one]}
          </button>
        ))}
      </div>
    </header>
  );
}

/** The title of what is seen. It also stands on the tab of the browser. */
export function Heading({ children }: { children: string }) {
  const { town } = useWords();
  useEffect(() => {
    document.title = `${children} · ${town}`;
  }, [children, town]);
  return (
    <h1 id="title" tabIndex={-1}>
      {children}
    </h1>
  );
}
