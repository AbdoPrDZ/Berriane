// Writes the request that people give to an AI together with their photographs, so it makes a 3D model that fits into the town.
// What it asks for is what `checkModel` checks: change both together.

import { toDegrees } from "../core/place.ts";
import { distance, inside, type Point } from "../core/shapes.ts";
import { MODEL_LIMITS } from "./glb.ts";
import type { Beside, Part, Spot } from "./spot.ts";

const WINDS = [
  "north",
  "north-east",
  "east",
  "south-east",
  "south",
  "south-west",
  "west",
  "north-west",
];
/** North is where z gets smaller. */
export const windOf = ([x, z]: Point) =>
  WINDS[(Math.round(Math.atan2(x, -z) / (Math.PI / 4)) + 8) % 8]!;

export interface Side {
  from: Point;
  to: Point;
  long: number;
  /** Where somebody looks who stands at the wall with their back to it. */
  looks: string;
  beside: Beside | undefined;
}

/** The sides of a building, in metres from its origin. */
export function sidesOf({ ring, beside }: Part, [x, z]: Point): Side[] {
  const near = (p: Point): Point => [p[0] - x, p[1] - z];
  return ring.map((a, i) => {
    const b = ring[(i + 1) % ring.length]!;
    const long = distance(a, b);
    let out: Point = [(b[1] - a[1]) / long, (a[0] - b[0]) / long];
    const middle: Point = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    if (inside([middle[0] + out[0] * 0.05, middle[1] + out[1] * 0.05], ring))
      out = [-out[0], -out[1]];
    return { from: near(a), to: near(b), long, looks: windOf(out), beside: beside?.[i] };
  });
}

export interface AboutBuilding {
  /** All its names, the first one in English. Empty for an ordinary house. */
  names: readonly string[];
  /** "Mosque" */
  kind?: string;
  look?: string;
  uncertain?: readonly string[];
}
export interface AboutPlace {
  /** One, or several that share walls, in the order of `of` in the parts of the spot. */
  buildings: readonly AboutBuilding[];
  spot: Spot;
  /** Metres above the sea. */
  land: (x: number, z: number) => number;
  /** The name of the file without its ending. */
  file: string;
  /** The language in which the AI talks to the person. */
  language: string;
}

const number = (value: number, digits = 2) => {
  const text = value.toFixed(digits);
  return Number(text) === 0 ? (0).toFixed(digits) : text;
};
const point = ([x, z]: Point) => `(${number(x)}, ${number(z)})`;
const BESIDE: Record<Beside, string> = {
  street: "a street",
  neighbour:
    "a neighbouring house touches it. Only what rises above that house can be seen, so this wall stays plain",
  open: "open ground",
};

const estimate = (high: number, levels: number | undefined) =>
  `${number(high, 1)} m high today${levels ? `, with ${levels} ${levels === 1 ? "level" : "levels"}` : ""}`;

/** Heights of several buildings, and which of their outlines are only estimates. */
function eachHeight(parts: readonly Part[]): string {
  const seen = new Set<number>();
  const rows = parts.flatMap(({ of = 0, high, levels, sure }) => {
    if (seen.has(of)) return [];
    seen.add(of);
    const basis = sure === false ? " Its outline was worked out by rule and not measured." : "";
    return `- Building ${of + 1}: ${high === undefined ? "its height is not known. Work it out from the photographs." : `${estimate(high, levels)}, counted from y = 0.`}${basis}`;
  });
  return `Heights in our town:
${rows.join("\n")}
These heights are estimates. If my photographs show something else, they are right, and you tell me.`;
}

function outline({ buildings, spot, land }: AboutPlace): string {
  const { parts, at, high, levels, sure } = spot;
  if (parts.length === 0)
    return `We have no outline of this building. Work out its length and width from my photographs: doors are about 2.1 m high, and a storey about 3 m. Ask me for one side that I can measure with steps. Its front may look to any direction: ask me which one, then turn the model so that this is right (z points south).`;
  const foot = land(...at);
  const tables = parts.map((part, i) => {
    const isPart = parts.length > 1 || part.what;
    const title = isPart
      ? `Part ${i + 1}${part.of === undefined ? "" : ` (building ${part.of + 1})`}${part.what ? `: ${part.what}` : ""}\n`
      : "";
    const rows = sidesOf(part, at).map(({ from, to, long, looks, beside }, k) => {
      const ground = land(...part.ring[k]!) - foot;
      return `| ${k + 1} | ${point(from)} | ${point(to)} | ${number(long, 1)} m | ${looks} | ${number(ground, 1)} m |${beside ? ` ${BESIDE[beside]} |` : ""}`;
    });
    const next = part.beside ? " Beside it |" : "";
    return `${title}| Side | From (x, z) | To (x, z) | Length | Looks to the | Ground at its first corner |${next}
|---|---|---|---|---|---|${next && "---|"}
${rows.join("\n")}`;
  });
  const isGroup = buildings.length > 1;
  const height = isGroup
    ? eachHeight(parts)
    : high === undefined
      ? "Its height is not known. Work it out from the photographs."
      : `In our town it is ${estimate(high, levels)}. This is an estimate. If my photographs show something else, they are right, and you tell me.`;
  const basis =
    sure === false
      ? "This outline was worked out by rule and not measured. If the photographs clearly show another shape, tell me before you change it."
      : isGroup
        ? "Keep these outlines exactly. The buildings have to fit to each other, and between their real neighbours and streets. An outline that was worked out by rule is named below: if the photographs clearly show another shape, tell me before you change it."
        : "Keep this outline exactly. The building has to fit between its real neighbours and streets.";
  return `All numbers are metres. x points east and z points south, so north is -z. (0, 0) is the origin of the model. "Ground" is the height of the ground compared with y = 0.

${tables.join("\n\n")}

${basis}
${height}`;
}

export function requestFor(about: AboutPlace): string {
  const { buildings, spot, file, language } = about;
  const isGroup = buildings.length > 1;
  const { lat, lon } = toDegrees({ x: spot.at[0], z: spot.at[1] });
  const place = `- Place: ${lat.toFixed(5)} N, ${lon.toFixed(5)} E, in Berriane, Ghardaïa Province, Algeria`;
  const told = ({ names, kind, look, uncertain = [] }: AboutBuilding) => [
    names.length
      ? `- Name: ${names.join(" / ")}`
      : "- An ordinary house without a name of its own. Ask me what it is if that matters.",
    kind && `- Kind: ${kind}`,
    !isGroup && place,
    look && `- What we know about its look: ${look}`,
    uncertain.length && `- What we do not know yet: ${uncertain.join(" ")}`,
  ];
  const known = isGroup
    ? [
        `These are ${buildings.length} buildings that share walls. Make one model that holds all of them, each on its own outline. Where this text says "the building", it means each of them, and the origin is the middle of them all. Do not mix them up: ask me which photograph shows which building when you are not certain. Where two of them touch, make no faces that nobody can see.`,
        place,
        ...buildings.flatMap((one, i) => [`\nBuilding ${i + 1}:`, ...told(one)]),
      ].filter(Boolean)
    : told(buildings[0]!).filter(Boolean);
  return `# Make a 3D model of ${isGroup ? "real buildings that stand side by side" : "a real building"} from my photographs

I am giving you photographs of a real building in Berriane, a town in Algeria. Please make a 3D model of it for "Berriane", a free and voluntary project that rebuilds the real town in 3D in the browser. The model is put into the town as it is, so it has to follow the measures and rules below.

Talk to me in ${language}, in simple words. I may know nothing about 3D. Keep the names of files and materials in English.

## 1. The most important rule: be honest

- Build only what the photographs show or what stands in this text.
- What no photograph shows stays a plain wall. Do not invent windows, doors, arches, domes, minarets, ornaments or writing.
- Do not take the look from other towns, also not from Ghardaïa or Beni Isguen.
- If a photograph shows another building than the one described here, tell me and stop.

## 2. The building

${known.join("\n")}

## 3. Its outline and its place

${outline(about)}

## 4. Before you build

1. Look at every photograph. If there are none, ask me for them and wait. Best is one of each side that can be seen, one from a corner, and one of the main door.
2. Tell me in a short list which side (number and direction) each photograph shows, and how many floors, doors and windows you count there, from left to right.
3. Work out sizes from things whose size is known: a door is about 2.1 m high, a person about 1.7 m, and the lengths of the sides stand above.
4. Ask me at most five short questions, only about what matters and what you cannot see. Then build. If I do not know an answer, leave that part plain.

## 5. Rules for the model

- One file: ${file}.glb (binary glTF 2.0). No other files, no compression, no extensions, no animation, no lights, no cameras.
- Unit: 1 = one metre. y points up, x east, z south. Do not turn or move the building to make it look better.
- Origin: (0, 0, 0) is the ground in the middle of the building, as in the outline above. Use the corners from the table as they are.
- Walls go down to 1 m below the lowest ground at their corners, so no gap shows on a slope. Do not make the ground, streets, neighbours, trees, cars or people.
- Roofs are flat terraces behind a low edge (parapet), unless a photograph shows something else. The roof is seen from above, so close it.
- Doors, windows, arches and balconies have real depth: openings lie 0.10 to 0.30 m deep in the wall, and frames, sills and cornices stand out. Do not only draw them as flat colours.
- Small things below 5 cm are left out. Round things have 12 to 24 sides. Flat walls have no more triangles than they need.
- Fewer than ${MODEL_LIMITS.usual} triangles together. Never more than ${MODEL_LIMITS.triangles}.
- All faces look outwards (counter-clockwise), with flat normals on straight walls. No holes, no doubled faces in the same place, no faces inside.
- No pictures (textures). Each material has one plain colour, taken from the photographs as it looks in even light, not in shade.
- The name of each material begins with one of these surfaces. Our program then gives it the right grain:
  - render: smooth plaster or paint on a wall
  - worn: rough or old plaster, terraces, concrete
  - stone: walls of visible stones
  - rock: natural rock
  - paving: floors and steps of stone
  - wood: doors, shutters, beams
  - tiles: ceramic tiles
  - metal: metal doors, grilles, railings
  - glass: panes
  Add the colour or use after it, for example: render-ochre, render-white, wood-door, metal-green.
- Name each object after what it is, for example: walls, parapet, main-door, windows-north, minaret.${isGroup ? " Begin each name with the number of its building, for example: building-2-walls." : ""}
- Writing on the building: leave a plain board there, and tell me what stands on it.

## 6. How to give me the file

- If you can run programs (for example Python): write a program that makes the geometry from the numbers above, run it, and give me ${file}.glb to download.
- If you cannot make files: give me one complete HTML page that builds the model with Three.js, shows it so that I can turn it with the mouse, and has a large button that saves ${file}.glb. Load Three.js version 0.180.0 with an import map from https://cdn.jsdelivr.net/npm/three@0.180.0/ and use GLTFExporter with { binary: true, onlyVisible: true }. The saved file holds only the building. Tell me to save the page as ${file}.html, open it in my browser and press the button.

## 7. Check it yourself before you give it to me

- Read the finished file again. Measure it: width, height, depth, lowest point, number of triangles, names of materials.
- Compare the width and depth with the outline, and the height with the photographs.
- If you can, draw it from each side and compare these pictures with my photographs. Correct what differs.
- Look at it from above: north is up when -z is up. Is the main door on the right side?

## 8. At the end, write for me

A short text in ${language} that I can copy into the form of the project:
- what is built after which photograph,
- what you guessed or left plain because nobody could see it,
- the height, and how you worked it out.

If I come back with a list of problems from the page of the project, correct them and give me the whole file again.
`;
}
