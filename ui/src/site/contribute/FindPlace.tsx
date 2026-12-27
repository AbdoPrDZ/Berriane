import { useState } from "react";
import { toPlace } from "../../core/place.ts";
import type { Point } from "../../core/shapes.ts";
import { positionIn, shortLink, type Position } from "../../data/position.ts";
import { ask, Failed } from "../../data/server.ts";
import { useAllTexts } from "../../store/texts.ts";
import { REACH } from "../../ui/plan.ts";
import { Button, Field } from "../kit/basics.tsx";
import { Trouble, useTask } from "../kit/tasks.tsx";

/** A position from elsewhere: numbers, a link of Google Maps, or where somebody stands at the moment. */
export function FindPlace({ onFind }: { onFind: (at: Point) => void }) {
  const words = useAllTexts().contribute;
  const [text, setText] = useState("");
  const [wrong, setWrong] = useState<string>();
  const { busy, failed, run } = useTask();
  const take = (position: Position) => {
    const { x, z } = toPlace(position.lat, position.lon);
    if (x < REACH.x0 || x > REACH.x1 || z < REACH.z0 || z > REACH.z1)
      return setWrong(words.notInTown);
    setWrong(undefined);
    onFind([x, z]);
  };
  const find = () => {
    setWrong(undefined);
    const found = positionIn(text);
    if (found) return take(found);
    if (!shortLink(text)) return setWrong(words.noPosition);
    // Only the server can see where a short link leads.
    void run(async () => take(await ask<Position>("POST", "position", { link: text })));
  };
  const here = () => {
    setWrong(undefined);
    void run(async () => {
      const { coords } = await new Promise<GeolocationPosition>((done, fail) =>
        navigator.geolocation.getCurrentPosition(done, fail, {
          enableHighAccuracy: true,
          timeout: 15_000,
        }),
      ).catch(() => {
        throw new Failed("position");
      });
      take({ lat: coords.latitude, lon: coords.longitude });
    });
  };
  return (
    <details className="group my-4 rounded-field border border-line bg-white/60 px-4">
      <summary className="flex min-h-11 list-none items-center gap-2 font-semibold text-brick [&::-webkit-details-marker]:hidden">
        <svg viewBox="0 0 24 24" className="size-5" aria-hidden>
          <path
            d="M12 21c-4-5-6.500-8-6.500-11a6.500 6.500 0 0 1 13 0c0 3-2.500 6-6.500 11zM12 7.500a2.500 2.500 0 1 0 .01 0"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
        </svg>
        {words.fromMaps}
      </summary>
      <div className="animate-rise pb-4">
        <Field
          label={words.position}
          hint={words.positionHint}
          required={false}
          dir="ltr"
          autoComplete="off"
          placeholder="32.83122, 3.76574"
          maxLength={2000}
          value={text}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => {
            // Not the whole form.
            if (event.key !== "Enter") return;
            event.preventDefault();
            find();
          }}
        />
        <div className="flex flex-wrap gap-2.5">
          <Button busy={busy} disabled={!text.trim()} onClick={find}>
            {words.showPlace}
          </Button>
          {"geolocation" in navigator && (
            <Button look="quiet" disabled={busy} onClick={here}>
              {words.whereIAm}
            </Button>
          )}
        </div>
        <Trouble failed={failed} text={wrong} />
      </div>
    </details>
  );
}
