import { lazy, Suspense, useMemo, useState, type ReactNode } from "react";
import type { Point } from "../../core/shapes.ts";
import type { Contribution, FileOf } from "../../data/contribution.ts";
import { givenFile } from "../../data/server.ts";
import { spotAgain } from "../../data/spot.ts";
import { useAllTexts } from "../../store/texts.ts";
import { useGivenName, useLandmarks, usePlaceName, useTown } from "../contribute/known.ts";
import { Measures, ringsOf, Sentences } from "../contribute/Model.tsx";
import { Actions, Badge, Bone, Bones, Button, ButtonLink, Empty, Small } from "../kit/basics.tsx";
import { Dialog } from "../kit/Dialog.tsx";
import { Trouble, useAccountWords, useAsked, useDate, useTask } from "../kit/tasks.tsx";
import { addressOf } from "../router.tsx";

const ModelView = lazy(() => import("../contribute/ModelView.tsx"));

/** What somebody sent themselves, and what became of it. */
export function Sent() {
  const words = useAllTexts().contribute;
  const { asking } = useAccountWords();
  const { found, failed } = useAsked<{ contributions: Contribution[] }>("contributions/mine");
  const givenName = useGivenName(useLandmarks());
  const start = <ButtonLink href={addressOf("contribute")}>{words.title}</ButtonLink>;
  if (!found) return failed ? <Trouble failed={failed} /> : <Bones label={asking} />;
  if (found.contributions.length === 0) return <Empty action={start}>{words.noneSent}</Empty>;
  return (
    <>
      <div className="mb-4">{start}</div>
      <div className="grid grid-cols-1 gap-4">
        {found.contributions.map((one) => (
          <Given key={one.id} one={one} name={givenName(one)}>
            {one.status !== "rejected" && <Way status={one.status} />}
            {one.note && (
              <blockquote
                dir="auto"
                className="mt-4 rounded-field border-s-4 border-brick bg-sand px-4 py-3 whitespace-pre-wrap"
              >
                {one.note}
              </blockquote>
            )}
          </Given>
        ))}
      </div>
    </>
  );
}

const STEPS = ["received", "accepted", "built"] as const;
/** How far it is. */
function Way({ status }: { status: Contribution["status"] }) {
  const words = useAllTexts().contribute;
  const at = STEPS.findIndex((one) => one === status);
  return (
    <ol aria-hidden className="mt-4 grid grid-cols-3 gap-2 text-sm">
      {STEPS.map((one, i) => (
        <li key={one} className={i <= at ? "font-semibold" : "text-soft"}>
          <span
            className={`mb-1 block h-1.5 rounded-full transition-colors duration-700 ${i <= at ? "bg-leaf" : "bg-ink/12"}`}
          />
          {words[`status-${one}`]}
        </li>
      ))}
    </ol>
  );
}

const TONE = { received: "plain", accepted: "good", built: "good", rejected: "dark" } as const;

/** One contribution with its files. Under it stands what the reader can do. */
export function Given({
  one,
  name,
  more,
  children,
}: {
  one: Contribution;
  name: string;
  more?: ReactNode;
  children?: ReactNode;
}) {
  const words = useAllTexts().contribute;
  const date = useDate();
  const { status, kind, created, files, buildings } = one;
  const placeName = usePlaceName(useLandmarks());
  const [large, setLarge] = useState<number>();
  const photos = files.filter((file) => file.kind === "photo");
  const altOf = (i: number) =>
    words.picture.replace("{i}", String(i + 1)).replace("{n}", String(photos.length));
  return (
    <article className="widget rounded-card bg-paper p-5 shadow-card sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h2 className="text-xl text-brick">
          <bdi>{name}</bdi>
        </h2>
        <Badge tone={TONE[status]} className="status">
          {words[`status-${status}`]}
        </Badge>
      </div>
      <Small>
        {words[kind]} · {date(created)}
        {more}
      </Small>
      {buildings.length > 0 && (
        <ul className="buildings mt-3 list-disc ps-6">
          {buildings.map(({ landmark, at }) => (
            <li key={`${landmark} ${at.join()}`}>
              <bdi>{placeName(landmark, at, true)}</bdi>
            </li>
          ))}
        </ul>
      )}
      {one.words && (
        <p className="mt-3 wrap-anywhere whitespace-pre-wrap" dir="auto">
          {one.words}
        </p>
      )}
      <Small className="mt-2 flex flex-wrap gap-x-4">
        {one.taken && <span>{words.takenAt.replace("{when}", one.taken)}</span>}
        {one.credit && <span>{words.thankTo.replace("{name}", one.credit)}</span>}
      </Small>
      {files.length === 0 && <Small className="mt-2 italic">{words.cleared}</Small>}
      {photos.length > 0 && (
        <ul className="thumbs mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {photos.map(({ id }, i) => (
            <li key={id}>
              <button
                type="button"
                onClick={() => setLarge(i)}
                className="block w-full overflow-hidden rounded-field bg-ink/9 shadow-card"
              >
                <img
                  src={givenFile(id, "small")}
                  loading="lazy"
                  alt={altOf(i)}
                  className="aspect-4/3 w-full object-cover transition duration-300 ease-soft hover:scale-105"
                />
              </button>
            </li>
          ))}
        </ul>
      )}
      {large !== undefined && (
        <Pictures
          all={photos}
          start={large}
          altOf={altOf}
          title={name}
          onClose={() => setLarge(undefined)}
        />
      )}
      {files[0]?.kind === "model" && <GivenModel file={files[0]} one={one} name={name} />}
      {children}
    </article>
  );
}

/** The photographs in large, one after the other. */
function Pictures({
  all,
  start,
  altOf,
  title,
  onClose,
}: {
  all: FileOf[];
  start: number;
  altOf: (i: number) => string;
  title: string;
  onClose: () => void;
}) {
  const words = useAccountWords();
  const [i, setI] = useState(start);
  const { id, about } = all[i]!;
  const [wide, high] = "size" in about ? about.size : [];
  const turn = (by: number) => setI((old) => (old + by + all.length) % all.length);
  return (
    <Dialog title={title} size="large" onClose={onClose}>
      <div
        onKeyDown={(event) => {
          const right = document.documentElement.dir === "rtl" ? -1 : 1;
          if (event.key === "ArrowRight") turn(right);
          if (event.key === "ArrowLeft") turn(-right);
        }}
      >
        <img
          key={id}
          src={givenFile(id)}
          alt={altOf(i)}
          width={wide}
          height={high}
          // The small one stands there until the whole one has come.
          style={{ backgroundImage: `url("${givenFile(id, "small")}")` }}
          className="mx-auto h-auto max-h-[62dvh] w-auto max-w-full animate-rise rounded-field bg-[length:100%_100%]"
        />
        {all.length > 1 && (
          <div className="mt-4 flex items-center justify-center gap-4">
            <Button look="quiet" autoFocus onClick={() => turn(-1)}>
              {words.previous}
            </Button>
            <span role="status">
              {i + 1} / {all.length}
            </span>
            <Button look="quiet" onClick={() => turn(1)}>
              {words.next}
            </Button>
          </div>
        )}
      </div>
    </Dialog>
  );
}

function GivenModel({ file, one, name }: { file: FileOf; one: Contribution; name: string }) {
  const words = useAllTexts().contribute;
  const { busy, run } = useTask({ loud: true });
  const [loaded, setLoaded] = useState<Blob>();
  const { model, warnings } = file.about as Extract<FileOf["about"], { warnings: string[] }>;
  return (
    <>
      {model && <Measures model={model} />}
      <Sentences all={warnings} />
      <Actions>
        <Button
          look="quiet"
          busy={busy}
          onClick={() =>
            void run(async () => {
              const answer = await fetch(givenFile(file.id));
              if (!answer.ok) throw new Error(`The model could not be loaded: ${answer.status}`);
              setLoaded(await answer.blob());
            })
          }
        >
          {words.look}
        </Button>
        <a
          href={givenFile(file.id)}
          download={`${one.landmark ?? one.id}.glb`}
          className="font-semibold text-indigo underline underline-offset-4"
        >
          {words.download.replace("{size}", Math.max(0.1, file.bytes / 1024 / 1024).toFixed(1))}
        </a>
      </Actions>
      {loaded && (
        <Dialog title={name} size="large" onClose={() => setLoaded(undefined)}>
          <OnOutline file={loaded} one={one} />
        </Dialog>
      )}
    </>
  );
}

const NONE: Point[][] = [];
/** The town is only loaded for whoever wants to see a model. */
function OnOutline({ file, one: { landmark, at, buildings } }: { file: Blob; one: Contribution }) {
  const town = useTown();
  const rings = useMemo(() => {
    if (!town || !at) return NONE;
    const all = buildings.length ? buildings : [{ landmark, at }];
    // The origin is the one it was made for, also when the outline of the town has changed since.
    const parts = all.flatMap((each) => spotAgain(each, town)?.parts ?? []);
    return ringsOf({ parts, at });
  }, [town, landmark, at, buildings]);
  const wait = <Bone className="h-96" />;
  if (!town) return wait;
  return (
    <Suspense fallback={wait}>
      <ModelView file={file} rings={rings} />
    </Suspense>
  );
}
