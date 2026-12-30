import { useEffect, useRef, useState } from "react";
import { publishContribution, type ForTeam } from "../data/contribution.ts";
import { tellPreview, useGiven, type NearGiven } from "../data/given.ts";
import { MOST_TRIANGLES } from "../data/published.ts";
import { ask, asFailed } from "../data/server.ts";
import { hang } from "../store/pins.ts";
import { useTexts, useWords, type Texts } from "../store/texts.ts";

/** Metres between the highest corner of a building and its mark. */
const ABOVE = 0.8;

/** Says of every contributed building near the visitor that nobody has verified it, and thanks whoever made it. */
export function GivenMarks() {
  const near = useGiven((given) => given.near);
  return near.map((one) => <Mark key={one.id} {...one} />);
}

function Mark({ top, credit }: NearGiven) {
  const words = useWords();
  const texts = useTexts((all) => all.texts);
  const element = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const [x, y, z] = top;
    // The names of the landmarks go before.
    return hang({ element: element.current!, at: [x, y + ABOVE, z], rank: 100 });
  }, [top, texts]);
  return (
    <div ref={element} className="given-pin">
      <b>{words.givenMark}</b>
      {credit && <bdi>{words.givenThanks.replace("{name}", credit)}</bdi>}
    </div>
  );
}

type Word = keyof Texts["ui"];
const REASONS: Record<string, Word> = {
  "sign-in": "previewNot",
  archived: "previewNot",
  forbidden: "previewNot",
  missing: "previewNot",
  invalid: "previewNot",
  heavy: "previewHeavy",
  landmark: "previewLandmark",
  occupied: "previewOccupied",
  house: "previewNoHouse",
  changed: "previewChanged",
};

/** For an auditor who looks at a model in the town before everybody sees it. */
export function Preview() {
  const words = useWords();
  const preview = useGiven((given) => given.preview);
  const [busy, setBusy] = useState(false);
  if (!preview) return null;
  const { id, status, ready, problem } = preview;
  const isIn = status === "built";
  const change = async () => {
    setBusy(true);
    try {
      const path = `contributions/${encodeURIComponent(id)}/publish`;
      const { contribution } = await (isIn
        ? ask<{ contribution: ForTeam }>("DELETE", path)
        : ask<{ contribution: ForTeam }>(
            "POST",
            path,
            publishContribution.parse({ from: status }),
          ));
      tellPreview({ status: contribution.status });
    } catch (error) {
      tellPreview({ problem: asFailed(error).problem });
    } finally {
      setBusy(false);
    }
  };
  const said: Word = problem
    ? (REASONS[problem] ?? "previewOffline")
    : isIn
      ? "previewPublished"
      : ready
        ? "previewReady"
        : "previewWait";
  return (
    <section className="preview" aria-label={words.preview}>
      <h2>{words.preview}</h2>
      <p role={problem ? "alert" : "status"}>
        {words[said].replace("{n}", String(MOST_TRIANGLES.fine))}
      </p>
      {!problem && status && (ready || isIn) && (
        <button type="button" disabled={busy} onClick={() => void change()}>
          {isIn ? words.unpublish : words.publish}
        </button>
      )}
    </section>
  );
}
