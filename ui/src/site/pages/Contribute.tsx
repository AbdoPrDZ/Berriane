import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { BUILDINGS_LIMITS, type Kind } from "../../data/contribution.ts";
import type { PublicNumbers } from "../../data/public.ts";
import { ask, Failed, give } from "../../data/server.ts";
import {
  isSame,
  joined,
  joining,
  refusalOf,
  spotAt,
  spotOfLandmark,
  without,
  type Refusal,
  type Spot,
} from "../../data/spot.ts";
import { useAccount } from "../../store/account.ts";
import { useAllTexts, useTexts } from "../../store/texts.ts";
import { FindPlace } from "../contribute/FindPlace.tsx";
import { isHouse, usePlaceName, useTown, type TownFiles } from "../contribute/known.ts";
import { MakeModel, type Model } from "../contribute/Model.tsx";
import { Photos, type Photo } from "../contribute/Photos.tsx";
import { PickMap } from "../contribute/PickMap.tsx";
import {
  Actions,
  Bone,
  Button,
  ButtonLink,
  Card,
  Check,
  Field,
  Select,
  TextArea,
  TextLink,
  Title,
  Trap,
} from "../kit/basics.tsx";
import { Dialog } from "../kit/Dialog.tsx";
import { Form, read, Trouble, useAccountWords, useTask } from "../kit/tasks.tsx";
import { Heading, Main } from "../Layout.tsx";
import { addressOf } from "../router.tsx";
import { fromRoot } from "../../data/root.ts";
import { Tick } from "./Contact.tsx";

/** Photographs and 3D models of a building, from anybody. */
export function Contribute() {
  const words = useAllTexts().contribute;
  const account = useAccountWords();
  const { state } = useAccount();
  const town = useTown();
  const [round, setRound] = useState(0);
  const [done, setDone] = useState(false);
  const { noUploads } = useAllTexts().site;
  /** Said before somebody takes the trouble. When it is not known, the server says it later. */
  const [isFull, setFull] = useState(false);
  useEffect(() => {
    ask<PublicNumbers>("GET", "public").then(
      ({ server }) => setFull(!server.takesFiles),
      (error: unknown) => console.warn(error),
    );
  }, []);
  return (
    <Main>
      <Heading>{words.title}</Heading>
      <Card>
        <p className="text-lg">{words.intro}</p>
        {state === "off" && <Trouble text={account.off} />}
        {isFull && <Trouble text={noUploads} />}
        {state === "out" && (
          <p className="mt-2">
            {words.noAccount} <TextLink href={addressOf("account")}>{words.signFirst}</TextLink>
          </p>
        )}
      </Card>
      {town ? (
        <Give key={round} town={town} isFull={isFull} onDone={() => setDone(true)} />
      ) : (
        <Card role="status" className="mt-5 grid gap-3">
          <span className="sr-only">{account.asking}</span>
          <Bone className="h-6 w-2/5" />
          <Bone className="h-11" />
          <Bone className="h-80" />
        </Card>
      )}
      {done && (
        <Dialog
          title={words.thanks}
          size="small"
          onClose={() => {
            setDone(false);
            setRound(round + 1);
            scrollTo({ top: 0, behavior: "smooth" });
          }}
        >
          <Tick />
          <p role="status" className="text-center text-lg">
            {words.thanksText}
          </p>
          <Actions className="justify-center">
            {state === "in" && (
              <ButtonLink href={addressOf("dashboard", "sent")}>{words.follow}</ButtonLink>
            )}
            <ButtonLink look="quiet" href={fromRoot("town/").href}>
              {words.toTown}
            </ButtonLink>
          </Actions>
        </Dialog>
      )}
    </Main>
  );
}

/** A landmark can be named in the address: `#landmark=town-hall`. */
function askedSpot({ landmarks, sites, ground }: TownFiles): Spot | undefined {
  const id = /^#landmark=([a-z0-9-]+)$/.exec(location.hash)?.[1];
  const one = landmarks.find((each) => each.id === id);
  return one && (spotOfLandmark(one, sites, ground) ?? unplaced(one.id));
}
/** Nobody knows where it stands. Photographs of it are welcome all the more. */
const unplaced = (landmark: string): Spot => ({ landmark, at: [0, 0], parts: [] });
const NONE: readonly Spot[] = [];

function Give({ town, isFull, onDone }: { town: TownFiles; isFull: boolean; onDone: () => void }) {
  const words = useAllTexts().contribute;
  const language = useTexts((texts) => texts.language!);
  const placeName = usePlaceName(town.landmarks);
  const [spots, setSpots] = useState<readonly Spot[]>(() => {
    const asked = askedSpot(town);
    return asked ? [asked] : NONE;
  });
  /** Buildings are added instead of chosen anew. */
  const [several, setSeveral] = useState(false);
  const [refused, setRefused] = useState<Refusal>();
  const spot = spots[0];
  const [kind, setKind] = useState<Kind>("photos");
  const [photos, setPhotos] = useState<readonly Photo[]>([]);
  const [model, setModel] = useState<Model>();
  const [missing, setMissing] = useState<string>();
  const [step, setStep] = useState<{ i: number; n: number }>();
  const { busy, failed, run } = useTask();
  /** What the server already has, so nothing is sent twice after a mistake. */
  const given = useRef(new Map<Blob, string>());
  const choose = (next: Spot) => {
    setMissing(undefined);
    setRefused(undefined);
    // Only buildings with walls can be joined.
    if (!several || !spot?.parts.length) return setSpots([next]);
    if (spots.some((one) => isSame(one, next))) return setSpots(without(spots, next));
    const why = refusalOf(spots, next);
    if (why) setRefused(why);
    else setSpots([...spots, next]);
  };
  const next = useMemo(() => (several ? joining(spots, town) : NONE), [several, spots, town]);
  const landmarks = [...town.landmarks].sort((a, b) =>
    a.name[language].localeCompare(b.name[language], language),
  );
  const nameOf = (one: Spot) => placeName(one.landmark, one.at, isHouse(one));
  const isPlaced =
    !spot?.landmark || town.landmarks.some(({ id, at }) => id === spot.landmark && at);

  const send = async (form: HTMLFormElement) => {
    const files = kind === "photos" ? photos.map(({ file }) => file) : model ? [model.file] : [];
    if (!spot) return setMissing(words.needPlace);
    if (files.length === 0 || (kind === "model" && model!.checked.problems.length > 0))
      return setMissing(kind === "photos" ? words.needPhotos : words.needModel);
    setMissing(undefined);
    const text = read(form, "words", "taken", "credit", "website");
    await run(async () => {
      try {
        for (const [i, file] of files.entries()) {
          setStep({ i: i + 1, n: files.length });
          if (!given.current.has(file))
            given.current.set(file, await give(kind === "photos" ? "photo" : "model", file));
        }
        const isGroup = spots.length > 1;
        await ask("POST", "contributions", {
          kind,
          landmark: isGroup ? null : (spot.landmark ?? null),
          at: isPlaced ? joined(spots, town.ground)!.at : null,
          buildings: isGroup ? spots.map(({ landmark = null, at }) => ({ landmark, at })) : [],
          ...text,
          files: files.map((file) => given.current.get(file)!),
          agreed: true,
        });
      } catch (error) {
        // The server forgets files after a day.
        if (error instanceof Failed && error.problem === "missing") given.current.clear();
        throw error;
      } finally {
        setStep(undefined);
      }
      photos.forEach(({ url }) => URL.revokeObjectURL(url));
      onDone();
    });
  };

  return (
    <Form onSend={(form) => void send(form)} className="mt-4 grid items-start gap-4 lg:grid-cols-2">
      <Card className="lg:row-span-2">
        <Title>{words.place}</Title>
        <p>{words.placeNote}</p>
        <Select
          label={words.landmark}
          value={(several ? spots.at(-1) : spot)?.landmark ?? ""}
          onChange={(event) => {
            const one = town.landmarks.find(({ id }) => id === event.target.value);
            if (one) choose(spotOfLandmark(one, town.sites, town.ground) ?? unplaced(one.id));
            else if (!several) setSpots(NONE);
          }}
        >
          <option value="">{words.fromList}</option>
          {landmarks.map(({ id, name }) => (
            <option key={id} value={id}>
              {name[language]}
            </option>
          ))}
        </Select>
        <FindPlace onFind={(at) => choose(spotAt(at, town, 12))} />
        <Check
          checked={several}
          onChange={(event) => {
            setSeveral(event.target.checked);
            setRefused(undefined);
            if (!event.target.checked) setSpots(spots.slice(0, 1));
          }}
        >
          {words.several}
        </Check>
        {several && (
          <p className="mb-3 text-sm text-soft">
            {words.severalNote.replace("{n}", String(BUILDINGS_LIMITS.count))}
          </p>
        )}
        <PickMap town={town} spots={isPlaced ? spots : NONE} next={next} onPick={choose} />
        <Trouble
          text={
            refused &&
            words[refused]
              .replace("{n}", String(BUILDINGS_LIMITS.count))
              .replace("{m}", String(BUILDINGS_LIMITS.long))
          }
        />
        <p role="status" className="mt-3 font-semibold">
          {spots.length > 1
            ? words.chosen.replace("{name}", words.together.replace("{n}", String(spots.length)))
            : spot
              ? words.chosen.replace("{name}", nameOf(spot))
              : words.nothingChosen}
        </p>
        {spots.length > 1 && (
          <ul className="buildings mt-2 grid gap-2">
            {spots.map((one) => (
              <li
                key={`${one.landmark} ${one.at.join()}`}
                className="flex animate-rise items-center justify-between gap-2 rounded-field bg-sand ps-4"
              >
                <bdi>{nameOf(one)}</bdi>
                <button
                  type="button"
                  aria-label={words.remove.replace("{name}", nameOf(one))}
                  onClick={() => choose(one)}
                  className="grid size-11 shrink-0 place-items-center rounded-field text-xl leading-none transition hover:bg-alarm hover:text-white"
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card>
        <h2 id="what" className="mb-3 text-xl text-brick">
          {words.what}
        </h2>
        <div className="mb-5 grid grid-cols-2 gap-3" role="radiogroup" aria-labelledby="what">
          <Way chosen={kind} one="photos" onChoose={setKind} label={words.photos}>
            M4 8h3l2-3h6l2 3h3v11H4zM12 10a3.500 3.500 0 1 0 .01 0
          </Way>
          <Way chosen={kind} one="model" onChoose={setKind} label={words.model}>
            M12 3l8 4.500v9L12 21l-8-4.500v-9zM4 7.500l8 4.500 8-4.500M12 12v9
          </Way>
        </div>
        <div key={kind} className="animate-rise">
          {kind === "photos" ? (
            <Photos photos={photos} onChange={setPhotos} />
          ) : spot ? (
            <MakeModel town={town} spots={spots} model={model} onModel={setModel} />
          ) : (
            <p className="font-semibold">{words.needPlace}</p>
          )}
        </div>
      </Card>

      <Card>
        <Title>{words.about}</Title>
        <TextArea
          label={words.words}
          hint={kind === "photos" ? words.wordsPhotos : words.wordsModel}
          name="words"
          rows={4}
          maxLength={2000}
        />
        <div className="grid gap-x-4 sm:grid-cols-2">
          {kind === "photos" && (
            <Field
              label={words.taken}
              hint={words.takenHint}
              name="taken"
              required={false}
              maxLength={60}
              dir="auto"
            />
          )}
          <Field
            label={words.credit}
            name="credit"
            required={false}
            maxLength={80}
            autoComplete="name"
            dir="auto"
          />
        </div>
        <Trap />
        <Check required>{words.agree}</Check>
        <Trouble failed={failed} text={missing} />
        <Actions>
          <Button type="submit" busy={busy} disabled={isFull} className="px-8">
            {words.send}
          </Button>
          <span role="status">
            {step && words.sending.replace("{i}", String(step.i)).replace("{n}", String(step.n))}
          </span>
        </Actions>
        {step && (
          <div aria-hidden className="mt-3 h-2 overflow-hidden rounded-full bg-brick/15">
            <div
              className="h-full rounded-full bg-brick transition-[width] duration-500 ease-soft"
              style={{ width: `${(100 * (step.i - 0.5)) / step.n}%` }}
            />
          </div>
        )}
      </Card>
    </Form>
  );
}

const Way = (one: {
  chosen: Kind;
  one: Kind;
  onChoose: (kind: Kind) => void;
  label: string;
  children: ReactNode;
}) => (
  <label className="flex cursor-pointer flex-col items-center gap-2 rounded-card border-2 border-line bg-white/60 p-4 text-center font-semibold transition duration-200 ease-soft hover:border-brick/50 has-checked:border-brick has-checked:bg-sand has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-indigo">
    <input
      type="radio"
      name="kind"
      className="sr-only"
      checked={one.chosen === one.one}
      onChange={() => one.onChoose(one.one)}
    />
    <svg viewBox="0 0 24 24" className="size-9 text-brick" aria-hidden>
      <path
        d={one.children as string}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
    {one.label}
  </label>
);
