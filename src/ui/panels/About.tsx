import { useEffect, useState } from "react";
import { fileAddress, loadCredits } from "../../data/load.ts";
import type { CreditFile } from "../../data/schemas.ts";
import { useAllTexts } from "../../store/texts.ts";
import { Title } from "./SidePanel.tsx";

/** The words of a licence that has to be handed on together with the work. */
const LICENCES: Record<string, string> = {
  "IBM Plex": "fonts/plex-licence.txt",
  "Reem Kufi": "fonts/kufi-licence.txt",
};

/** What this town is made of, what nobody knows, and whose works are part of it. */
export function About() {
  const { ui, about, works } = useAllTexts();
  const [credits, setCredits] = useState<CreditFile>([]);
  useEffect(() => {
    let gone = false;
    loadCredits().then(
      (all) => gone || setCredits(all),
      (error: unknown) => console.warn(error),
    );
    return () => {
      gone = true;
    };
  }, []);
  return (
    <>
      <Title>{ui.about}</Title>
      {about.map(({ title, text }) => (
        <div key={title}>
          <h3>{title}</h3>
          {text.map((one) => (
            <p key={one}>{one}</p>
          ))}
        </div>
      ))}
      <h3>{ui.credits}</h3>
      <p>{ui.creditsIntro}</p>
      <ul className="credits">
        {credits.map(({ author, licence, sources, works: made }) => (
          <li key={author + licence}>
            <b dir="ltr">{author}</b>
            <span>{made.map((one) => works[one]!.name).join(" · ")}</span>
            <span dir="ltr">
              {sources.map((source, i) => (
                <a key={source} href={source} target="_blank" rel="noreferrer">
                  {sources.length > 1
                    ? new URL(source).pathname.split("/").at(-1)
                    : shortOf(source)}
                  {i < sources.length - 1 && " "}
                </a>
              ))}
            </span>
            <span>
              {ui.licence}: <LicenceOf author={author} licence={licence} />
            </span>
          </li>
        ))}
      </ul>
      <h3>{ui.changes}</h3>
      <ul className="credits">
        {[...new Set(credits.flatMap((one) => one.works))].map((one) => (
          <li key={one}>
            <b>{works[one]!.name}</b>
            <span>{works[one]!.changes}</span>
          </li>
        ))}
      </ul>
    </>
  );
}

function LicenceOf({ author, licence }: { author: string; licence: string }) {
  const file = Object.entries(LICENCES).find(([name]) => author.startsWith(name))?.[1];
  return file ? (
    <a href={fileAddress(file)} target="_blank" rel="noreferrer" dir="ltr">
      {licence}
    </a>
  ) : (
    <bdi>{licence}</bdi>
  );
}

const shortOf = (address: string) => new URL(address).host.replace(/^www\./, "");
