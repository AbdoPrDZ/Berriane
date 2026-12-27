import { useMemo } from "react";
import type { Landmark } from "../../data/schemas.ts";
import { entryOf, search } from "../../core/search.ts";
import type { Best } from "../../camera/opening.ts";
import { usePage } from "../../store/page.ts";
import { belowBars, flightHere, select } from "../../store/select.ts";
import { isCalm } from "../../store/settings.ts";
import { useAllTexts, useTexts } from "../../store/texts.ts";
import { useView } from "../../store/view.ts";
import { Icon } from "../icons.tsx";
import { Title } from "./SidePanel.tsx";

/** All places, and the search in them. */
export function Places() {
  const texts = useAllTexts();
  const language = useTexts((spoken) => spoken.language!);
  const { facts, asked } = usePage();
  const { ui, categories } = texts;
  const entries = useMemo(
    () =>
      (facts?.landmarks ?? []).map(({ id, name, other, category }) =>
        entryOf(id, [name[language], ...Object.values(name), ...other, categories[category] ?? ""]),
      ),
    [facts, language, categories],
  );
  const found = search(entries, asked).map((id) => facts!.landmarks.find((one) => one.id === id)!);
  return (
    <>
      <Title>{ui.places}</Title>
      <form
        role="search"
        onSubmit={(event) => {
          event.preventDefault();
          // The enter key takes the best one.
          if (asked.trim() && found[0]) select(found[0].id);
        }}
      >
        <label className="hidden" htmlFor="search">
          {ui.search}
        </label>
        <input
          id="search"
          type="search"
          data-first
          autoComplete="off"
          enterKeyHint="search"
          placeholder={ui.searchHint}
          value={asked}
          onChange={(event) => usePage.setState({ asked: event.target.value })}
        />
      </form>
      {!asked.trim() && <BestViews />}
      <p className="found" role="status">
        {found.length ? ui.found.replace("{n}", String(found.length)) : ui.nothingFound}
      </p>
      <ul className="places">
        {found.map((one) => (
          <li key={one.id}>
            <button type="button" onClick={() => select(one.id)}>
              <span className="name">{one.name[language]}</span>
              <Second one={one} />
              <span className="kind">
                {categories[one.category]}
                {one.gone ? ` · ${ui.gone}` : ""}
                {one.place === "unknown" ? ` · ${ui.placeUnknown}` : ""}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

/** Views that show the town best, and the opening flight once more. */
function BestViews() {
  const { ui, views: names } = useAllTexts();
  const { views, close } = usePage();
  const canWalk = useView((view) => view.canWalk);
  if (!views) return null;
  const go = ({ above, stand }: Best) => {
    close();
    if (above) useView.getState().show(belowBars(above));
    else if (stand) useView.getState().stand(stand);
  };
  return (
    <section aria-labelledby="best-views">
      <h3 id="best-views">{ui.views}</h3>
      <ul className="views">
        {!isCalm() && (
          <li>
            <button
              type="button"
              onClick={() => {
                close();
                useView.getState().play(flightHere(views.opening));
              }}
            >
              <Icon name="fly" /> {ui.opening}
            </button>
          </li>
        )}
        {views.best.map((one) => (
          <li key={one.id}>
            <button type="button" disabled={!one.above && !canWalk} onClick={() => go(one)}>
              {names[one.id]}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The Arabic name beside a Latin one, and the other way round. */
function Second({ one: { name } }: { one: Landmark }) {
  const language = useTexts((spoken) => spoken.language);
  const other = language === "ar" ? "fr" : "ar";
  return (
    <span className="second" lang={other} dir={other === "ar" ? "rtl" : "ltr"}>
      {name[other]}
    </span>
  );
}
