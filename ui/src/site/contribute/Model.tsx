import { lazy, Suspense, useEffect, useMemo, useState, type ReactNode } from "react";
import { boxOf, type Point } from "../../core/shapes.ts";
import { besideOutline, checkModel, type Checked } from "../../data/glb.ts";
import { requestFor } from "../../data/request.ts";
import { joined, type Spot } from "../../data/spot.ts";
import { useAllTexts, useTexts } from "../../store/texts.ts";
import { Actions, Bone, Button, Small } from "../kit/basics.tsx";
import { Dialog } from "../kit/Dialog.tsx";
import { useCopy } from "../kit/tasks.tsx";
import { FileField } from "./FileField.tsx";
import type { TownFiles } from "./known.ts";

// Three.js is only loaded when there is a model to show.
const ModelView = lazy(() => import("./ModelView.tsx"));

const SPOKEN = { ar: "Arabic", fr: "French", en: "English" } as const;

export interface Model {
  file: File;
  checked: Checked;
}

type English = typeof import("../../../../data/texts/en.json");
/** The request is in English, whatever language the page speaks. */
function useEnglish(): English | undefined {
  const [found, setFound] = useState<English>();
  useEffect(() => {
    import("../../../../data/texts/en.json").then(
      ({ default: texts }) => setFound(texts),
      (error: unknown) => console.warn(error),
    );
  }, []);
  return found;
}

export function MakeModel({
  town,
  spots,
  model,
  onModel,
}: {
  town: TownFiles;
  /** At least one. */
  spots: readonly Spot[];
  model: Model | undefined;
  onModel: (model: Model | undefined) => void;
}) {
  const words = useAllTexts().contribute;
  const language = useTexts((texts) => texts.language!);
  const english = useEnglish();
  const copy = useCopy();
  const [shows, setShows] = useState(false);
  const spot = useMemo(() => joined(spots, town.ground)!, [spots, town]);
  const request = useMemo(() => {
    if (!english) return undefined;
    const buildings = spots.map(({ landmark }) => {
      const one = town.landmarks.find(({ id }) => id === landmark);
      const told = one && english.landmarks[one.id as keyof English["landmarks"]];
      return {
        names: one ? [one.name.en, one.name.ar, ...one.other] : [],
        ...(one && { kind: english.categories[one.category as keyof English["categories"]] }),
        ...(told && { look: told.look, uncertain: told.uncertain }),
      };
    });
    return requestFor({
      buildings,
      spot,
      land: (x, z) => town.ground.at(x, z),
      file: spot.landmark ?? `${spots.length > 1 ? "houses" : "house"}_${spot.at.join("_")}`,
      language: SPOKEN[language],
    });
  }, [english, town, spots, spot, language]);

  return (
    <>
      <p>{words.modelNote}</p>
      <ol className="mt-5 grid gap-6">
        <Step number={1} title={words.step1}>
          <p>{words.step1Text}</p>
        </Step>
        <Step number={2} title={words.step2}>
          <p>{words.step2Text}</p>
          {spot.parts.length === 0 && (
            <p className="mt-2 rounded-field border-s-4 border-brick bg-sand px-4 py-2.5">
              {words.noOutline}
            </p>
          )}
          <Actions>
            <Button disabled={!request} onClick={() => void copy(request!)}>
              {words.copyRequest}
            </Button>
            <Button look="quiet" disabled={!request} onClick={() => setShows(true)}>
              {words.showRequest}
            </Button>
          </Actions>
        </Step>
        <Step number={3} title={words.step3}>
          <p>{words.step3Text}</p>
        </Step>
        <Step number={4} title={words.step4} last>
          <p className="mb-3">{words.step4Text}</p>
          <FileField
            label={words.chooseModel}
            accept=".glb,model/gltf-binary"
            onFiles={([file]) =>
              void file!
                .arrayBuffer()
                .then((bytes) =>
                  onModel({ file: file!, checked: checkModel(new Uint8Array(bytes)) }),
                )
            }
          />
          {model && <Result model={model} spot={spot} />}
        </Step>
      </ol>
      {shows && request && (
        <Dialog title={words.step2} size="large" onClose={() => setShows(false)}>
          <textarea
            readOnly
            dir="ltr"
            lang="en"
            aria-label={words.showRequest}
            value={request}
            className="h-[55dvh] w-full resize-none rounded-field border border-line bg-white p-4 font-mono text-sm leading-relaxed"
          />
          <Actions className="justify-end">
            <Button onClick={() => void copy(request)}>{words.copyRequest}</Button>
          </Actions>
        </Dialog>
      )}
    </>
  );
}

const Step = (one: { number: number; title: string; last?: boolean; children: ReactNode }) => (
  <li className="relative ps-13">
    <span
      aria-hidden
      className="absolute start-0 top-0 grid size-9 place-items-center rounded-full bg-brick font-names font-semibold text-white"
    >
      {one.number}
    </span>
    {!one.last && (
      <span aria-hidden className="absolute start-[1.05rem] top-11 -bottom-4 w-0.5 bg-brick/20" />
    )}
    <h3 className="pt-1 pb-1 text-lg">{one.title}</h3>
    {one.children}
  </li>
);

/** The outline of a place in metres from the origin of its model. */
export const ringsOf = ({ parts, at: [x, z] }: Spot): Point[][] =>
  parts.map(({ ring }) => ring.map(([px, pz]): Point => [px - x, pz - z]));

/** What the check says, the measures, and the model itself. */
function Result({ model: { file, checked }, spot }: { model: Model; spot: Spot }) {
  const words = useAllTexts().contribute;
  const rings = useMemo(() => ringsOf(spot), [spot]);
  const { problems, warnings: found, model } = checked;
  const { x0, z0, x1, z1 } = boxOf(rings.flat());
  const warnings =
    model && rings.length ? [...found, ...besideOutline(model, [x1 - x0, z1 - z0])] : found;
  const wrong = problems.length > 0;
  return (
    <div className="mt-4 animate-rise">
      <p
        role="status"
        className={
          wrong
            ? "rounded-field border-s-4 border-alarm bg-alarm/8 px-4 py-2.5"
            : "rounded-field border-s-4 border-leaf bg-leaf/10 px-4 py-2.5"
        }
      >
        <bdi>{file.name}</bdi>: <b>{wrong ? words.problems : words.fits}</b>
      </p>
      {!wrong && warnings.length > 0 && <p className="mt-3">{words.warnings}</p>}
      <Sentences all={[...problems, ...warnings]} />
      {model && <Measures model={model} />}
      {!wrong && (
        <Suspense fallback={<Bone className="mt-3 h-72" />}>
          <ModelView file={file} rings={rings} />
        </Suspense>
      )}
    </div>
  );
}

export function Sentences({ all }: { all: readonly string[] }) {
  const words = useAllTexts().contribute;
  const copy = useCopy();
  if (all.length === 0) return null;
  const text = `The page of the project checked the file and found this. Please correct it and give me the whole file again:\n${all.map((one) => `- ${one}`).join("\n")}`;
  return (
    <>
      <ul
        className="sentences my-3 list-disc rounded-field bg-sand py-3 ps-8 pe-4"
        lang="en"
        dir="ltr"
      >
        {all.map((one) => (
          <li key={one}>{one}</li>
        ))}
      </ul>
      <Button look="quiet" onClick={() => void copy(text)}>
        {words.copyProblems}
      </Button>
    </>
  );
}

export function Measures({ model: { size, triangles } }: { model: NonNullable<Checked["model"]> }) {
  const words = useAllTexts().contribute;
  return (
    <Small className="mt-3">
      {words.measures
        .replace("{w}", String(size[0]))
        .replace("{h}", String(size[1]))
        .replace("{d}", String(size[2]))
        .replace("{n}", String(triangles))}
    </Small>
  );
}
