// What the page needs to know about the landmarks: names, places, views. The sentences are in data/texts/.

import { toPlace } from "../../ui/src/core/place.ts";
import { boxOf, inside, type Point } from "../../ui/src/core/shapes.ts";
import type {
  Landmark,
  LandmarkDatabase,
  LandmarkFile,
  PictureList,
} from "../../ui/src/data/schemas.ts";
import { drawLandmarks, type Drawn } from "../../ui/src/world/landmarks/draw.ts";
import type { View } from "../../ui/src/world/landmarks/landmark.ts";
import type { Town } from "../../ui/src/world/town.ts";
import { sizeOf } from "../lib/pictures.ts";

/** Metres of the eyes of a grown-up above the ground. */
const EYES = 1.65;
/** A view that begins higher than this above the ground is none for somebody who walks. */
const ON_FOOT = 4;
/** Metres to a wall beside somebody who stands before a landmark. */
const ROOM = 0.4;
/** How far down the view from above looks. */
const DOWN = 0.66;
/** The same for somebody who stands before a board: seen from behind, they would hide it. */
const PAST = 0.2;
/** Radians that the view from above is turned away from the front, so two sides are seen. */
const ASIDE = 0.35;

const RAD = Math.PI / 180;
const round = (value: number, step = 100) => Math.round(value * step) / step;
const isGone = (category: string) => category.endsWith("lost");

/** The landmarks the page shows, in the order of the database. */
export function makeLandmarks(
  { landmarks, links }: LandmarkDatabase,
  { pictures }: PictureList,
  town: Town,
  isFree: (at: Point) => boolean,
): LandmarkFile {
  const drawn = new Map(drawLandmarks(town).map((one) => [one.id, one]));
  return {
    links,
    pictures: pictures.map((one) => ({
      id: one.id,
      size: sizeOf(one),
      author: one.author,
      source: one.source,
      licence: one.licence,
    })),
    landmarks: landmarks
      .filter(({ model }) => model !== "not shown")
      .map((one) => landmarkOf(one, drawn.get(one.id), town, pictures, isFree)),
  };
}

function landmarkOf(
  one: LandmarkDatabase["landmarks"][number],
  model: Drawn | undefined,
  { ground, sites }: Town,
  pictures: PictureList["pictures"],
  isFree: (at: Point) => boolean,
): Landmark {
  const land = (x: number, z: number) => ground.at(x, z);
  const { id, name, category, position, appearance, sign, view, above, history } = one;
  const heard = history.map(({ year, source }) => ({ year, sources: source.split(/,\s*/) }));

  /** From where to look at it. Those of the models come first. */
  const views: View[] = model?.views.length
    ? model.views
    : view
      ? [
          {
            eye: [view.from[0], land(...view.from) + EYES, view.from[1]],
            to: [view.to[0], land(...view.to) + 1.4, view.to[1]],
          },
        ]
      : [];
  const front = views[0];
  const low = views.find(({ eye }) => eye[1] - land(eye[0], eye[2]) < ON_FOOT);
  const before = low && inTheStreet(low, isFree);

  const rings = model
    ? sites[id]!.map(({ shape }) => shape[0]!)
    : sign
      ? [squareAround(sign.at, 1.5)]
      : [];
  const place = position.lat === null ? undefined : toPlace(position.lat, position.lon!);
  const middle: Point | undefined = model
    ? onIt([model.middle[0], model.middle[2]], rings)
    : (sign?.at ?? (place && [place.x, place.z]));
  const top = model ? topOf(model) : middle && land(...middle) + (sign ? 2.4 : 14);

  const far = view?.far ?? Math.max(70, 40 + (model?.reach ?? 8) * 2.4);
  const lookAt = model || sign ? middle : view?.to;
  return {
    id,
    name: { ar: name.ar, fr: name.fr, en: name.en },
    other: name.other ?? [],
    category,
    place: position.confidence,
    look: appearance.confidence,
    shows: model ? "model" : sign ? "sign" : middle || view ? "land" : "nothing",
    gone: isGone(category),
    ...(middle && {
      at: [round(middle[0]), round(top!), round(middle[1])] as const,
      high: round(top! - land(...middle), 10),
    }),
    ground: rings.map((ring) => ring.map(([x, z]): Point => [round(x), round(z)])),
    ...(rings.length && { top: round(top!) }),
    ...(front &&
      lookAt && {
        above: {
          x: round(lookAt[0]),
          z: round(lookAt[1]),
          turn: round(
            above ? above.turn * RAD : directionOf(front) + (view?.far ? 0 : ASIDE),
            1000,
          ),
          tilt: above ? round(above.tilt * RAD, 1000) : view?.far ? 0.4 : DOWN,
          far: above?.far ?? round(far, 1),
        },
      }),
    ...(before && {
      before: [
        round(before.eye[0]),
        round(before.eye[2]),
        round(directionOf(before) + (model ? 0 : sign ? PAST : 0), 1000),
        round(-Math.min(0.5, Math.max(-0.3, riseOf(before))), 1000),
      ] as const,
    }),
    ...(sign && {
      sign: {
        at: [sign.at[0], round(land(...sign.at)), sign.at[1]] as const,
        turn: round((sign.turn * Math.PI) / 180, 1000),
        says: sign.says,
      },
    }),
    marks: (model?.marks ?? []).map(({ at, about }) => ({
      at: at.map((value) => round(value)),
      about,
    })),
    history: heard,
    sources: [...new Set([...one.sources, ...heard.flatMap(({ sources }) => sources)])],
    pictures: pictures.filter(({ landmarks }) => landmarks.includes(id)).map((one) => one.id),
  } as Landmark;
}

/** The middle of a street with a bend lies beside it. Then the closest place on it counts. A yard in the middle is right. */
function onIt([x, z]: Point, rings: Point[][]): Point {
  const isOn = (p: Point) => rings.some((ring) => inside(p, ring));
  if (isOn([x, z])) return [x, z];
  for (let far = 0.5; far < 3; far += 0.5)
    for (let i = 0; i < 24; i++) {
      const [ux, uz] = [Math.cos((i * Math.PI) / 12), Math.sin((i * Math.PI) / 12)];
      if (isOn([x + ux * far, z + uz * far]) && isOn([x + ux * (far + 2), z + uz * (far + 2)]))
        return [x + ux * (far + 1), z + uz * (far + 1)];
    }
  return [x, z];
}

/** Some views look through a house that stands in between. Somebody on foot comes nearer, up to the street behind it. */
function inTheStreet({ eye: [x, y, z], to }: View, isFree: (at: Point) => boolean): View {
  const far = Math.hypot(to[0] - x, to[2] - z);
  const [ux, uz] = [(to[0] - x) / far, (to[2] - z) / far];
  for (let gone = 0; gone < far - 2; gone += 0.25) {
    const at: Point = [x + ux * gone, z + uz * gone];
    // With room for the shoulders.
    const around = [
      at,
      [at[0] + uz * ROOM, at[1] - ux * ROOM],
      [at[0] - uz * ROOM, at[1] + ux * ROOM],
    ];
    if ((around as Point[]).every(isFree)) return { eye: [at[0], y, at[1]], to };
  }
  throw new Error(`Nobody can stand between ${x}, ${z} and ${to[0]}, ${to[2]}`);
}

/** From north towards east. */
const directionOf = ({ eye, to }: View) => Math.atan2(to[0] - eye[0], eye[2] - to[2]);
/** Radians up from level. */
const riseOf = ({ eye, to }: View) =>
  Math.atan2(to[1] - eye[1], Math.hypot(to[0] - eye[0], to[2] - eye[2]));

function topOf({ shapes }: Drawn): number {
  let top = -Infinity;
  const { position } = shapes[0]!;
  for (let i = 1; i < position.length; i += 3) top = Math.max(top, position[i]!);
  return top;
}

function squareAround([x, z]: Point, half: number): Point[] {
  const { x0, z0, x1, z1 } = boxOf([
    [x - half, z - half],
    [x + half, z + half],
  ]);
  return [
    [x0, z0],
    [x1, z0],
    [x1, z1],
    [x0, z1],
  ];
}
