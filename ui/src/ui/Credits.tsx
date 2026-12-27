import { useEffect, useState } from "react";
import { fileAddress, loadCredits } from "../data/load.ts";
import type { CreditFile } from "../data/schemas.ts";
import { useAllTexts } from "../store/texts.ts";

/** The words of a licence that has to be handed on together with the work. */
const LICENCES: Record<string, string> = {
  "IBM Plex": "fonts/plex-licence.txt",
  "Reem Kufi": "fonts/kufi-licence.txt",
  "Noto Sans": "fonts/noto-licence.txt",
};

/** Whose works are part of the town, and how they were changed. */
export function Credits({ titles: Heading }: { titles: "h2" | "h3" }) {
  const { ui, works } = useAllTexts();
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
      <Heading>{ui.credits}</Heading>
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
      <Heading>{ui.changes}</Heading>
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
