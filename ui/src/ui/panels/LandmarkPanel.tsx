import { useEffect, useRef } from "react";
import type { Landmark, LandmarkFile } from "../../data/schemas.ts";
import { fileAddress } from "../../data/load.ts";
import { landmarkOf, usePage } from "../../store/page.ts";
import { goTo, select } from "../../store/select.ts";
import { useAllTexts, useTexts, type Texts } from "../../store/texts.ts";
import { useView } from "../../store/view.ts";
import { Icon } from "../icons.tsx";
import { Title } from "./SidePanel.tsx";

const PLACE = { sure: "placeSure", probable: "placeProbable", unknown: "placeNotKnown" } as const;
const LOOK = {
  photographed: "lookPhotographed",
  partly: "lookPartly",
  unknown: "lookNotKnown",
} as const;
/** How many of three dots are filled. */
const LEVEL = { sure: 3, probable: 2, photographed: 3, partly: 2, unknown: 1 } as const;

/** Everything that is known about a landmark, and what is not. */
export function LandmarkPanel({ id }: { id: string }) {
  const facts = usePage((page) => page.facts);
  const canWalk = useView((view) => view.canWalk);
  const language = useTexts((texts) => texts.language!);
  const texts = useAllTexts();
  const one = landmarkOf(facts, id);
  const told = texts.landmarks[id];
  if (!facts || !one || !told) return null;
  const { ui } = texts;
  const others = (["ar", "fr", "en"] as const).filter((other) => other !== language);
  return (
    <>
      <p className="kind">{texts.categories[one.category]}</p>
      <Title>{one.name[language]}</Title>
      <p className="other-names">
        {others.map((other) => (
          <span key={other} lang={other} dir={other === "ar" ? "rtl" : "ltr"}>
            {one.name[other]}
          </span>
        ))}
        {one.other.map((other) => (
          <span key={other} dir="auto">
            {other}
          </span>
        ))}
      </p>
      <Badges {...one} ui={ui} />
      <div className="actions">
        {one.above && (
          <button type="button" onClick={() => select(id)}>
            <Icon name="overview" />
            {ui.fromAbove}
          </button>
        )}
        {one.before && (
          <button type="button" disabled={!canWalk} onClick={() => goTo(id)}>
            <Icon name="walk" />
            {ui.standBefore}
          </button>
        )}
      </div>
      <p className="give">
        {ui.knowPlace} <a href={`../contribute/#landmark=${id}`}>{ui.givePicture}</a>
      </p>
      <Pictures ids={one.pictures} facts={facts} texts={texts} />
      <h3>{ui.today}</h3>
      <p>{told.look}</p>
      {told.past && (
        <>
          <h3>{ui.past}</h3>
          <p>{told.past}</p>
        </>
      )}
      <h3>{ui.history}</h3>
      {told.history.length ? (
        <ol className="history">
          {told.history.map((text, i) => (
            <li key={text}>
              <b>{one.history[i]?.year ?? ui.yearUnknown}</b>
              <span>{text}</span>
            </li>
          ))}
        </ol>
      ) : (
        <p>{ui.noHistory}</p>
      )}
      <Doubts all={told.uncertain} title={ui.uncertain} />
      <h3>{ui.sources}</h3>
      <ul className="sources">
        {one.sources.map((source) => (
          <li key={source}>
            {facts.links[source] ? (
              <a href={facts.links[source]} target="_blank" rel="noreferrer">
                {texts.sources[source]}
              </a>
            ) : (
              texts.sources[source]
            )}
          </li>
        ))}
      </ul>
    </>
  );
}

function Badges({ place, look, ui }: Pick<Landmark, "place" | "look"> & { ui: Texts["ui"] }) {
  return (
    <dl className="badges" aria-label={ui.sure}>
      <div>
        <dt>{ui.place}</dt>
        <dd data-level={LEVEL[place]}>{ui[PLACE[place]]}</dd>
      </div>
      <div>
        <dt>{ui.look}</dt>
        <dd data-level={LEVEL[look]}>{ui[LOOK[look]]}</dd>
      </div>
    </dl>
  );
}

/** What is not certain. The numbers are the same as those that hang on the model. */
function Doubts({ all, title }: { all: string[]; title: string }) {
  const doubt = usePage((page) => page.doubt);
  const pressed = useRef<HTMLLIElement>(null);
  useEffect(() => {
    if (doubt !== undefined) pressed.current?.scrollIntoView({ block: "center" });
  }, [doubt]);
  return (
    <>
      <h3>{title}</h3>
      <ol className="doubts">
        {all.map((text, i) => (
          <li key={text} ref={i === doubt ? pressed : undefined} aria-current={i === doubt}>
            {text}
          </li>
        ))}
      </ol>
    </>
  );
}

interface PicturesOf {
  ids: string[];
  facts: LandmarkFile;
  texts: Texts;
}

function Pictures({ ids, facts, texts }: PicturesOf) {
  return ids.map((id) => {
    const { size, author, licence, source } = facts.pictures.find((one) => one.id === id)!;
    const caption = texts.pictures[id]!;
    return (
      <figure key={id}>
        <img
          src={fileAddress(`photos/${id}.webp`)}
          width={size[0]}
          height={size[1]}
          alt={caption}
          loading="lazy"
        />
        <figcaption>
          {caption}
          {". "}
          <a href={source} target="_blank" rel="noreferrer">
            {texts.ui.ofPlace.replace("{author}", author).replace("{licence}", licence)}
          </a>
        </figcaption>
      </figure>
    );
  });
}
