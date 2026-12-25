// The Barbora mosque as it is today: the building of 1960 around the old minaret.
//
// The west side was measured in two photographs of the street, the roof in the photograph `barbora-roof`. No picture shows
// the other three sides from the street, so they stay plain.

import { centreOf, inset, signedArea, type Point } from "../../core/shapes.ts";
import { colour, lighter, type Builder, type Paint } from "../shapes/builder.ts";
import { canopy, door, glazed, pipe, shutters } from "../shapes/joinery.ts";
import {
  block,
  circle,
  fill,
  panel,
  prism,
  shapeOf,
  straight,
  turnedBody,
  wall,
  type Band,
  type Detail,
  type Face,
  type Opening,
} from "../shapes/masonry.ts";
import { widthAt } from "../shapes/tower.ts";
import type { Make } from "./landmark.ts";
import { profileOf } from "./old-minaret.ts";

const OCHRE: Paint = { colour: colour("#d49b54"), layer: "render", worn: 0.15 };
const FOOT: Paint = { colour: colour("#775750"), layer: "render", worn: 0.4 };
const TURQUOISE: Paint = { colour: colour("#9cc4ca"), layer: "render", worn: 0.25 };
const FLOOR: Paint = { colour: colour("#d8d0c0"), layer: "worn", worn: 0.2 };
const GREEN: Paint = { colour: colour("#578a70"), layer: "metal" };
const DOOR: Paint = { colour: colour("#467a60"), layer: "metal" };
const WOOD: Paint = { colour: colour("#5e3a26"), layer: "wood" };
const WHITE: Paint = { colour: colour("#dfe3e0"), layer: "render", worn: 0.1 };
const PALE: Paint = { colour: colour("#b3dbe6"), layer: "render", worn: 0.15 };
const TILES: Paint = { colour: colour("#c0a98d"), layer: "tiles" };
const RED: Paint = { colour: colour("#7a4038"), layer: "metal" };
const DARK: Paint = { colour: colour("#241f1b"), layer: "render" };

export const barboraMosque: Make = (ground, sites) => {
  const outline = sites["barbora-mosque"]![0]!.shape[0]!;
  const ring = signedArea(outline) > 0 ? outline : outline.toReversed();
  // The west side runs from the south-west corner to the north.
  const start = ring.findIndex((p) => p[1] === Math.max(...ring.map(([, z]) => z)));
  const corners = [...ring.slice(start), ...ring.slice(0, start)];
  const tower = centreOf(sites["old-minaret"]![0]!.shape[0]!);
  /** The roof terrace, 4.6 m above the foot of the minaret. */
  const terrace = ground.at(...tower) + 4.6;
  const foot = (x: number, z: number) => ground.at(x, z);
  const sides = corners.map((a, i) => ({ a, b: corners[(i + 1) % corners.length]! }));
  const west = straight(sides[0]!.a, sides[0]!.b, terrace + 3, foot);
  const [ux, uz] = [-west.front(0, 0)[2], west.front(0, 0)[0]];
  /** Metres from the south-west corner to the middle of the minaret. */
  const middle = (tower[0] - corners[0]![0]) * ux + (tower[1] - corners[0]![1]) * uz;
  /** Depth of the rooms along the west side: they hide the foot of the minaret. */
  const street = ground.at(...tower);
  const [nx, , nz] = west.front(0, 0);
  const deep =
    (corners[0]![0] - tower[0]) * nx +
    (corners[0]![1] - tower[1]) * nz +
    widthAt(profileOf(street), terrace) +
    0.12;
  const tops = [3, 1.9, 1.9, 1.9, 1.9, 1.3].map((over) => terrace + over);
  const faces = sides.map(({ a, b }, i) => (i ? straight(a, b, tops[i]!, foot) : west));
  const south = faces.at(-1)!;

  return {
    draw(to, detail) {
      faces.forEach((face, i) => {
        const band: Band = { to: (s) => face.foot(s) + 1.25, paint: FOOT };
        const openings = i ? [] : openingsOfWest(face, middle);
        const holes = openings.filter(({ kind }) => kind !== "shutters");
        wall(to, face, [band, { to: tops[i]!, paint: OCHRE }], detail === 2 ? [] : holes, detail);
        if (!i) closeWest(to, face, openings, detail, middle);
        parapet(to, face, [0, face.long], [terrace, tops[i]!], 0.28);
      });
      // Over the southern edge of the terrace a turquoise wall with a row of small windows, and the end of the rooms.
      const row = 9.4;
      const [from, until] = [south.long - deep - row, south.long - deep];
      const windows = Array.from({ length: 8 }, (_, i): Opening => ({
        at: from + 0.75 + (i * (row - 1.5)) / 7,
        wide: 0.5,
        low: terrace + 1.75,
        high: terrace + 2.3,
        deep: 0.28,
      }));
      const lifted: Face = { ...south, foot: () => tops[5]! + 0.45, top: terrace + 2.9 };
      const end = terrace + 3;
      wall(
        to,
        lifted,
        [{ to: terrace + 2.9, paint: TURQUOISE }],
        detail === 2 ? [] : windows,
        detail,
        [from, until],
      );
      wall(to, lifted, [{ to: end, paint: OCHRE }], [], detail, [until, south.long]);
      parapet(to, south, [from, until], [terrace, terrace + 2.9], 0.28, windows, detail);
      parapet(to, south, [until, south.long], [terrace, end], 0.28);

      const floor = inset(corners, 0.25);
      if (floor) to.level(floor, terrace, FLOOR);
      rooms(to, west, middle, terrace, deep, detail);
      skylights(to, terrace, detail);
    },
    barriers: [{ ring: corners, low: terrace - 8, high: terrace + 1.9 }],
    marks: [
      { at: faces[3]!.at(faces[3]!.long / 2, terrace - 2, 0.1), about: 0 },
      { at: faces[1]!.at(faces[1]!.long / 2, terrace - 2, 0.1), about: 0 },
      { at: [83, terrace + 1.8, -151], about: 3 },
    ],
    views: [
      { eye: west.at(-5, west.foot(0) + 1.7, 1.4), to: west.at(20, west.foot(0) + 4, 0) },
      { eye: [104, terrace + 9, -108], to: [78, terrace, -145] },
    ],
  };
};

type Kind = "shutters" | "dark" | "door" | "side door" | "arch" | "window" | "pair" | "hatch";
type Part = Opening & { kind: Kind };

/** Measured along the wall from the corner. Heights are counted from the eye of the photographer, 1.9 m above the street. */
function openingsOfWest(face: Face, tower: number): Part[] {
  const eye = face.foot(4.1) + 1.88;
  const part = (kind: Kind, at: number, wide: number, low: number, high: number, more = {}) =>
    ({ kind, at, wide, low: eye + low, high: eye + high, ...more }) as Part;
  const onStreet = (kind: Kind, at: number, wide: number, tall: number, more = {}) => {
    const low = face.foot(at) + 0.12;
    return { kind, at, wide, low, high: low + tall, ...more } as Part;
  };
  return [
    part("shutters", 2.76, 1.22, 1.38, 3.2),
    part("shutters", 6.07, 1.22, 1.38, 3.2),
    part("shutters", 2.85, 0.98, -0.65, 0.33),
    part("shutters", 4.55, 0.94, -0.65, 0.33),
    part("hatch", 3.38, 1.05, -1.55, -0.84, { deep: 0.06 }),
    part("dark", 7.2, 0.38, -0.3, 0.34, { deep: 0.15 }),
    onStreet("door", 8.05, 0.78, 1.85, { deep: 0.12 }),
    part("window", 10.7, 0.85, -0.41, 1, { deep: 0.1 }),
    onStreet("side door", tower + 3.35, 1.45, 2.75, { deep: 0.4 }),
    onStreet("arch", tower + 9.4, 1.5, 3.25, { deep: 0.55, arch: 0.75 }),
    ...[12.2, 13.5].map((at): Part => {
      const low = face.foot(tower + at) + 1.75;
      return {
        kind: "pair",
        at: tower + at,
        wide: 0.95,
        low,
        high: low + 2.1,
        deep: 0.2,
        arch: 0.47,
      };
    }),
  ];
}

function closeWest(to: Builder, face: Face, parts: Part[], detail: Detail, tower: number) {
  for (const part of parts) {
    const { at, wide, low, high, deep = 0.2, kind } = part;
    const [s0, s1] = [at - wide / 2, at + wide / 2];
    if (kind === "shutters") shutters(to, face, part, GREEN, detail);
    else if (detail === 2)
      panel(to, face, [s0, s1], [low, high], 0.03, kind === "arch" ? WOOD : DOOR);
    else if (kind === "hatch") {
      door(to, face, part, DOOR, detail, { leaves: 2, boards: false });
      shutters(
        to,
        face,
        { at, wide: wide - 0.2, low: high - 0.34, high: high - 0.06 },
        DOOR,
        detail,
        {
          out: -deep,
        },
      );
    } else if (kind === "door") door(to, face, part, DOOR, detail);
    else if (kind === "window")
      glazed(to, face, part, { ...WHITE, colour: colour("#b9cfda") }, detail);
    else if (kind === "dark") {
      fill(to, face, shapeOf(part, detail), DARK, { out: -deep });
      block(to, face, [s0 - 0.15, s1 + 1.1], [high + 0.04, high + 0.12], [0, 0.3], OCHRE);
    } else if (kind === "side door") {
      // Above the green leaf there is a light panel, and a canopy in front.
      const leaf = low + 1.75;
      fill(
        to,
        face,
        [
          [s0, leaf],
          [s1, leaf],
          [s1, high],
          [s0, high],
        ],
        WHITE,
        { out: -deep },
      );
      door(to, face, { ...part, high: leaf }, DOOR, detail);
      frame(to, face, part, detail);
      canopy(to, face, { at, wide: wide + 0.7, y: high + 0.32, deep: 1.05 }, GREEN, detail);
    } else if (kind === "arch") {
      fill(to, face, shapeOf(part, detail), WHITE, { out: -deep });
      const leaf = { at, wide: wide - 0.16, low, high: high - 0.8, deep: deep - 0.05 };
      door(to, face, leaf, WOOD, detail, { leaves: 2 });
      frame(to, face, part, detail);
      block(to, face, [s0 - 0.1, s1 + 0.1], [face.foot(at) - 0.4, low], [-deep, 0.32], {
        colour: colour("#b8ada0"),
        layer: "worn",
      });
    } else {
      fill(to, face, shapeOf(part, detail), DARK, { out: -deep });
      frame(to, face, part, detail);
      // Small columns with a green head stand on both sides.
      if (detail === 0)
        for (const s of [s0 + 0.09, s1 - 0.09]) {
          const [x, , z] = face.at(s, low, -0.09);
          turnedBody(
            to,
            [x, z],
            [
              [0.075, low],
              [0.06, low + 0.08],
              [0.055, high - 0.62],
            ],
            8,
            WHITE,
          );
          turnedBody(
            to,
            [x, z],
            [
              [0.055, high - 0.62],
              [0.09, high - 0.5],
              [0.09, high - 0.46],
            ],
            8,
            DOOR,
          );
        }
    }
  }
  if (detail === 2) return;
  const eye = face.foot(4.1) + 1.88;
  block(to, face, [6.45, 6.95], [eye - 0.72, eye - 0.07], [0, 0.12], RED);
  if (detail) return;
  const pipes: Paint = { ...OCHRE, colour: lighter(OCHRE.colour, 0.92) };
  pipe(to, face, 9.7, [face.foot(9.7) + 0.4, eye + 3.4], pipes);
  pipe(to, face, tower - 2.6, [face.foot(tower - 2.6), eye + 2.6], pipes);
  pipe(to, face, tower + 6.7, [face.foot(tower + 6.7) + 1.1, face.foot(tower + 6.7) + 5], pipes);
}

/** The green line around an opening. */
function frame(to: Builder, face: Face, part: Part, detail: Detail) {
  const { at, wide, low, high } = part;
  const outside = { at, wide: wide + 0.24, low, high: high + 0.12 };
  fill(to, face, shapeOf(outside), GREEN, {
    holes: [shapeOf({ ...part, low: low + 0.002 }, detail)],
    out: 0.012,
  });
}

/** The inner side and the top of a wall that rises over the terrace. */
function parapet(
  to: Builder,
  face: Face,
  [s0, s1]: [number, number],
  [low, high]: [number, number],
  thick: number,
  windows: Opening[] = [],
  detail: Detail = 2,
) {
  const [p, q] = [face.at(s1, 0, -thick), face.at(s0, 0, -thick)];
  const back = straight([p[0], p[2]], [q[0], q[2]], high, () => low);
  const turned = windows.map((one) => ({ ...one, at: s1 - one.at, deep: 0 }));
  wall(to, back, [{ to: high, paint: TURQUOISE }], detail === 2 ? [] : turned, detail);
  const [l, r] = [s1, s0];
  to.quad(
    [face.at(l, high, 0), face.at(r, high, 0), face.at(r, high, -thick), face.at(l, high, -thick)],
    TURQUOISE,
  );
  for (const [s, turn] of [
    [s0, false],
    [s1, true],
  ] as const) {
    const [a, b] = turn ? [-thick, 0] : [0, -thick];
    to.quad(
      [face.at(s, low, a), face.at(s, low, b), face.at(s, high, b), face.at(s, high, a)],
      OCHRE,
    );
  }
}

/** Low rooms beside the minaret, and the box over the stairs in the north-east. */
function rooms(
  to: Builder,
  west: Face,
  tower: number,
  terrace: number,
  deep: number,
  detail: Detail,
) {
  const top = terrace + 2.9;
  const [from, until] = [0.2, tower + 7.5];
  const at = (s: number, out: number): Point => {
    const [x, , z] = west.at(s, 0, out);
    return [x, z];
  };
  // Its front looks east, over the terrace.
  const front = straight(at(until, -deep), at(from, -deep), top, () => terrace);
  const doors = [tower + 3.1, tower - 3].map((s): Opening => ({
    at: until - s,
    wide: 0.95,
    low: terrace,
    high: terrace + 2.05,
    deep: 0.25,
  }));
  wall(to, front, [{ to: top, paint: TURQUOISE }], detail === 2 ? [] : doors, detail);
  if (detail < 2) for (const one of doors) fill(to, front, shapeOf(one), DARK, { out: -0.25 });
  const side = straight(at(until, -0.2), at(until, -deep), top, () => terrace);
  wall(to, side, [{ to: top, paint: TURQUOISE }]);
  to.level([at(from, 0), at(until, 0), at(until, -deep), at(from, -deep)], top, {
    ...TURQUOISE,
    colour: colour("#86aaa6"),
    layer: "worn",
  });

  const stairs: Point[] = [
    [81.6, -149.8],
    [82.6, -153.6],
    [87, -151.2],
    [86.6, -148.8],
  ];
  const box = signedArea(stairs) > 0 ? stairs : stairs.toReversed();
  prism(to, box, terrace, terrace + 2.4, TURQUOISE);
  const face = straight(box.at(-1)!, box[0]!, terrace + 2.4, () => terrace);
  if (detail < 2)
    panel(
      to,
      face,
      [face.long / 2 - 0.45, face.long / 2 + 0.45],
      [terrace, terrace + 2],
      0.02,
      DARK,
    );
}

function skylights(to: Builder, terrace: number, detail: Detail) {
  // Eight sides, a band of tiles, and a low pale-blue dome.
  const at: Point = [87.2, -137];
  const turn = Math.PI / 8 - 0.13;
  const walls = circle(at, 2.55, 8, turn);
  prism(to, walls, terrace, terrace + 1.75, TILES, { lid: null });
  prism(to, circle(at, 2.72, 8, turn), terrace + 1.75, terrace + 1.9, PALE);
  const line: [number, number][] = [
    [2.66, terrace + 1.9],
    [2.2, terrace + 2.42],
    [1.35, terrace + 2.98],
    [0, terrace + 3.4],
  ];
  turnedBody(to, at, line, 8, PALE, { edges: true, turn });
  walls.forEach((a, i) => {
    if (i % 2) return;
    const face = straight(a, walls[(i + 1) % 8]!, terrace + 1.75, () => terrace);
    const opening = { at: face.long / 2, wide: 0.8, low: terrace + 0.45, high: terrace + 1.35 };
    if (detail === 2) return;
    panel(to, face, [opening.at - 0.4, opening.at + 0.4], [opening.low, opening.high], 0.01, DARK);
    for (const side of [-0.62, 0.62])
      shutters(to, face, { ...opening, at: opening.at + side, wide: 0.42 }, DOOR, detail, {
        leaves: 1,
      });
  });

  // A square box with slats under a flat roof.
  const box: Point[] = [
    [73.2, -160.5],
    [69.4, -164],
    [72.4, -167.5],
    [76.2, -164],
  ];
  prism(to, box, terrace, terrace + 0.95, TURQUOISE, { lid: null });
  const over = centreOf(box);
  const grown = box.map(([x, z]): Point => [
    over[0] + (x - over[0]) * 1.08,
    over[1] + (z - over[1]) * 1.08,
  ]);
  prism(to, grown, terrace + 0.95, terrace + 1.08, TURQUOISE, { lid: null });
  prism(
    to,
    grown,
    terrace + 1.08,
    terrace + 1.4,
    { ...FLOOR, colour: colour("#b9c4b8") },
    {
      over: grown.map(([x, z]): Point => [
        over[0] + (x - over[0]) * 0.1,
        over[1] + (z - over[1]) * 0.1,
      ]),
    },
  );
  box.forEach((a, i) => {
    const face = straight(a, box[(i + 1) % 4]!, terrace + 0.95, () => terrace);
    if (detail === 2) return;
    for (const share of [0.2, 0.5, 0.8])
      shutters(
        to,
        face,
        { at: face.long * share, wide: 1.05, low: terrace + 0.22, high: terrace + 0.82 },
        DOOR,
        detail,
      );
  });

  // A flat box over a shaft.
  const low: Point[] = [
    [79.6, -152.4],
    [79, -155.6],
    [82.4, -156.2],
    [83, -153],
  ];
  prism(to, low, terrace, terrace + 1.2, TURQUOISE);
  to.level(circle([81, -154.3], 0.7, 8), terrace + 1.215, DARK);
}
