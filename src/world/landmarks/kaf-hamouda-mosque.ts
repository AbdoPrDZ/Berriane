// The Kaf Hamouda mosque: a tall block at the corner, a long gallery on the road with a porch, a white court with arches,
// the hall under one large roof, the slim minaret, and the wing of the school next to it.
//
// Its outline was traced on the aerial view. Its front on the road was read off a film and a photograph taken at night; the
// sides no picture shows stay plain.

import { centreOf, type Point } from "../../core/shapes.ts";
import { coveredWay, imposts, spot } from "../shapes/building.ts";
import { colour, type Paint } from "../shapes/builder.ts";
import { front, mass, row, sideOfRing, type Hole } from "../shapes/mass.ts";
import { block, turnedBody, type Opening } from "../shapes/masonry.ts";
import { minaret, TALL } from "./kaf-hamouda-minaret.ts";
import { beforePorch, drawPorch, porchGround, type Porch } from "./kaf-hamouda-porch.ts";
import type { Make } from "./landmark.ts";

const OCHRE: Paint = { colour: colour("#d9ab68"), layer: "render", worn: 0.22 };
const BLUE: Paint = { colour: colour("#b4bfb8"), layer: "render", worn: 0.6 };
const WHITE: Paint = { colour: colour("#ebe5d6"), layer: "render", worn: 0.08 };
const GREEN: Paint = { colour: colour("#5d9c84"), layer: "render" };
const PALE: Paint = { colour: colour("#e6dfcc"), layer: "tiles" };
const TERRACE: Paint = { colour: colour("#e9e2cf"), layer: "worn", worn: 0.15 };
const TURQUOISE: Paint = { colour: colour("#a9cdcb"), layer: "render", worn: 0.2 };
const ROOF: Paint = { colour: colour("#cdae83"), layer: "worn", worn: 0.3 };
const FRAME: Paint = { colour: colour("#6f9481"), layer: "metal" };
const PALE_GREEN: Paint = { colour: colour("#9ccbb4"), layer: "metal" };
const WOOD: Paint = { colour: colour("#6d3f29"), layer: "wood" };
const STEEL: Paint = { colour: colour("#b9bab6"), layer: "metal" };
const SCHOOL: Paint = { colour: colour("#bf9265"), layer: "render", worn: 0.25 };
const RED: Paint = { colour: colour("#946050"), layer: "render", worn: 0.45 };
const GREY: Paint = { colour: colour("#a7a8a2"), layer: "metal" };

/** Heights in metres above the road at the northern corner. */
const HIGH = { block: 11, gallery: 7.4, second: 8.3, wing: 8.9, hall: 9.4, south: 9.8, school: 8 };
/** Metres along the front from that corner: the porch, and where the gallery becomes higher. */
const PORCH = { from: 15, to: 19.6, deep: 3.2 };
const STEP_UP = 32;
/** The corner block is so wide on the road. */
const CORNER = 8.1;

export const kafHamouda: Make = (ground, sites) => {
  const land = (x: number, z: number) => ground.at(x, z);
  const [
    corner = [],
    gallery = [],
    court = [],
    wing = [],
    hall = [],
    garden = [],
    northEast = [],
    terrace = [],
    east = [],
    south = [],
    tower = [],
    ,
    schoolFront = [],
    schoolAlley = [],
    schoolCourt = [],
    schoolEast = [],
  ] = sites["kaf-hamouda-mosque"]!.map(({ shape }) => shape[0]!);
  const road = land(...corner[0]!);
  const up = (metres: number) => road + metres;

  // --- The front of the gallery, measured from its southern end
  const west = sideOfRing(gallery, 6, up(HIGH.gallery), land);
  const s = (u: number) => west.long + CORNER - u;
  const cut = s(STEP_UP);
  // The same cut on the side of the court.
  const [cutWest, cutEast] = [spot(west, cut, 0), across(spot(west, cut, 0), gallery)];
  const [g0, g1, g2, g3, g4, g5, g6] = gallery as [Point, Point, Point, Point, Point, Point, Point];
  const northPart = [g0, g1, cutEast, cutWest];
  const southPart = [cutWest, cutEast, g2, g3, g4, g5, g6];
  const lattice = (u: number): Hole => ({
    kind: "lattice",
    paint: OCHRE,
    at: s(u),
    wide: 1.15,
    low: up(6.3),
    high: up(6.95),
    deep: 0.16,
  });
  const window = (u: number, y: number, wide = 0.85, high = 1.15): Hole => ({
    kind: "glazed",
    paint: FRAME,
    at: s(u),
    wide,
    low: up(y),
    high: up(y + high),
    deep: 0.14,
  });
  const northHoles = [12, 17.4, 22.8, 28.2].map(lattice);
  const southHoles: Hole[] = [
    lattice(34),
    { ...window(37.6, 6.25, 1.9, 0.6), kind: "barred" },
    ...[40.7, 44.1, 50.8, 55.4, 60.3].map((u) => window(u, 4)),
    ...[51.3, 56].map((u) => window(u, 1.75, 0.85, 1)),
    {
      kind: "door",
      paint: PALE_GREEN,
      at: s(47.3),
      wide: 1.15,
      low: west.foot(s(47.3)) + 0.1,
      high: west.foot(s(47.3)) + 2.35,
      deep: 0.18,
    },
  ];

  const porch: Porch = {
    face: west,
    span: [s(PORCH.to), s(PORCH.from)],
    deep: PORCH.deep,
    floor: land(...spot(west, s((PORCH.from + PORCH.to) / 2), PORCH.deep)) + 0.52,
  };
  const walked = porchGround(porch);

  // --- The arches around the court
  const paved = Math.max(...court.map((p) => land(...p))) + 0.08;
  const arches = (count: number, [from, to]: [number, number], wide: number, spring: number) =>
    row(count, [from, to], {
      kind: "free",
      paint: WHITE,
      wide,
      low: paved - 1,
      high: paved + spring + wide / 2,
      arch: wide / 2,
      deep: 0.4,
    });
  const courtWest = sideOfRing(gallery, 1, up(HIGH.gallery), land);
  const westArches = arches(7, [0.4, courtWest.long - 0.3], 2.9, 2.5);
  const courtEast = sideOfRing(wing, 3, up(HIGH.wing), land);
  // The corner block covers the northern end of this wall.
  const eastArches = arches(8, [1.2, 37.4], 3.3, 2.1);
  const courtWindows = row(8, [1.2, 37.4], {
    kind: "glazed",
    paint: WHITE,
    wide: 0.95,
    low: up(5.6),
    high: up(7.1),
    deep: 0.16,
  });

  // --- The arches of the hall towards the garden court
  const hallSouth = sideOfRing(hall, 2, up(HIGH.hall), land);
  const raised = Math.max(...garden.map((p) => land(...p))) + 0.35;
  const gardenArches: Opening[] = row(8, [0.3, hallSouth.long - 0.3], {
    kind: "free",
    paint: WHITE,
    wide: 2.75,
    low: raised - 1,
    high: raised + 2.05 + 1.375,
    arch: 1.375,
    deep: 0.32,
  });

  const schoolBase = land(...schoolFront[4]!);
  const classrooms = (low: number, high: number): Hole[] =>
    row(6, [1, sideLong(schoolFront, 4) - 1.4], {
      kind: "shutters",
      paint: GREY,
      wide: 1.7,
      low: schoolBase + low,
      high: schoolBase + high,
      deep: 0.12,
      leaves: 3,
    });

  const at = centreOf(tower);
  const [a, b] = [tower[2]!, tower[3]!];
  const turn = -Math.atan2(b[1] - a[1], b[0] - a[0]);
  const foot = land(...at);
  const middle = centreOf(hall);

  return {
    draw(to, detail) {
      const ochre = { wall: OCHRE, foot: { high: 1, paint: BLUE } };
      // --- The block at the corner
      mass(
        to,
        land,
        {
          ...ochre,
          ring: corner,
          floor: up(HIGH.block - 0.6),
          top: up(HIGH.block),
          roof: ROOF,
          holes: {
            0: [
              {
                kind: "glazed",
                paint: WHITE,
                at: 5.4,
                wide: 1.1,
                low: up(5.9),
                high: up(7.9),
                arch: 0.55,
                deep: 0.2,
                edge: { wide: 0.12, paint: WHITE },
              },
            ],
            3: [5.3, 1.6].map((at) => ({ ...window(0, 6.65, 1.05, 0.8), at })),
          },
        },
        detail,
      );

      // --- The gallery on the road
      const outer = [
        { to: (x: number) => west.foot(x) + 1, paint: BLUE },
        { to: up(HIGH.gallery), paint: OCHRE },
      ];
      front(to, west, outer, northHoles, detail, [cut, west.long]);
      const higher = [outer[0]!, { to: up(HIGH.second), paint: OCHRE }];
      front(to, { ...west, top: up(HIGH.second) }, higher, southHoles, detail, [0, cut]);
      mass(
        to,
        land,
        {
          wall: OCHRE,
          roof: TERRACE,
          ring: northPart,
          floor: up(HIGH.gallery - 1.1),
          top: up(HIGH.gallery),
          skip: [1, 3],
        },
        detail,
      );
      mass(
        to,
        land,
        {
          wall: OCHRE,
          roof: TERRACE,
          ring: southPart,
          floor: up(HIGH.second - 0.6),
          top: up(HIGH.second),
          skip: [1, 6],
        },
        detail,
      );

      // --- The white court
      to.level(court, paved, PALE);
      const inner = { wall: WHITE, floor: PALE };
      const line = paved + 4.35;
      front(
        to,
        courtWest,
        [
          { to: line, paint: WHITE },
          { to: up(HIGH.gallery), paint: OCHRE },
        ],
        westArches,
        detail,
      );
      const level = { foot: () => paved - 0.1 };
      const ways = { deep: 3.1, ceiling: paved + 4.25, thick: 0.4 };
      const span: [number, number] = [0.2, courtWest.long - 0.2];
      coveredWay(
        to,
        { ...courtWest, ...level },
        { ...ways, arches: westArches, span },
        inner,
        detail,
      );
      const eastBands = [
        { to: line, paint: WHITE },
        { to: up(HIGH.wing), paint: OCHRE },
      ];
      front(to, courtEast, eastBands, [...eastArches, ...courtWindows], detail);
      const door = { at: 19, wide: 1.6, low: paved, high: paved + 2.4, deep: 0.15, paint: WOOD };
      coveredWay(
        to,
        { ...courtEast, ...level },
        { ...ways, arches: eastArches, span: [1, 37.6], doors: [{ ...door, leaves: 2 }] },
        inner,
        detail,
      );
      if (detail < 2) {
        imposts(to, courtWest, westArches, 0.4, GREEN);
        imposts(to, courtEast, eastArches, 0.4, GREEN);
      }

      // --- The hall
      const hallTop = up(HIGH.hall);
      const flat = { wall: OCHRE, roof: TERRACE, inner: TURQUOISE };
      mass(
        to,
        land,
        { ...flat, ring: wing, floor: up(HIGH.wing - 1), top: up(HIGH.wing), skip: [3] },
        detail,
      );
      mass(to, land, { ...flat, ring: hall, floor: hallTop - 1, top: hallTop, skip: [2] }, detail);
      const hallBands = [
        { to: raised + 3.7, paint: WHITE },
        { to: hallTop, paint: OCHRE },
      ];
      front(
        to,
        hallSouth,
        hallBands,
        gardenArches.map((one): Hole => ({ ...one, kind: "free", paint: WHITE })),
        detail,
      );
      coveredWay(
        to,
        { ...hallSouth, foot: () => raised - 0.1 },
        {
          arches: gardenArches,
          span: [0.15, hallSouth.long - 0.15],
          deep: 2.8,
          ceiling: raised + 3.65,
          thick: 0.32,
        },
        { wall: { ...GREEN, colour: colour("#cfe0d2") }, floor: PALE },
        detail,
      );
      if (detail < 2) imposts(to, hallSouth, gardenArches, 0.32, GREEN);
      // A mast with three lamps in the middle of the roof.
      const mast: [number, number][] = [
        [0.06, hallTop - 1.02],
        [0.04, hallTop + 2.2],
      ];
      if (detail < 2) turnedBody(to, middle, mast, 5, STEEL);

      // --- The other parts of the mosque
      const plain = { wall: OCHRE, roof: ROOF };
      mass(to, land, { ...plain, ring: northEast, floor: up(8.4), top: up(9) }, detail);
      mass(
        to,
        land,
        { wall: OCHRE, roof: TERRACE, ring: terrace, floor: up(5.6), top: up(6.6) },
        detail,
      );
      mass(to, land, { ...plain, ring: east, floor: up(8.2), top: up(8.8) }, detail);
      const rooms = [0.9, 4.1].flatMap((y) =>
        row(5, [1, sideLong(south, 3) - 1.5], {
          kind: "glazed",
          paint: FRAME,
          wide: 0.85,
          low: up(y + 1),
          high: up(y + 2.15),
          deep: 0.14,
        }),
      );
      mass(
        to,
        land,
        {
          ...ochre,
          ring: south,
          floor: up(HIGH.south - 0.6),
          top: up(HIGH.south),
          roof: ROOF,
          holes: { 3: rooms },
        },
        detail,
      );
      drawPorch(to, porch, detail);
      minaret(to, at, turn, foot, detail);

      // --- The school next to the mosque
      const school = { wall: SCHOOL, roof: ROOF, foot: { high: 1.15, paint: RED } };
      const schoolTop = schoolBase + HIGH.school;
      mass(
        to,
        land,
        {
          ...school,
          ring: schoolFront,
          floor: schoolTop - 0.35,
          top: schoolTop,
          holes: { 4: [...classrooms(1.3, 3.1), ...classrooms(4.6, 6.9)] },
        },
        detail,
      );
      const street = sideOfRing(schoolFront, 4, schoolTop, land);
      if (detail < 2)
        block(to, street, [0, street.long], [schoolTop - 0.14, schoolTop], [0, 0.1], SCHOOL);
      for (const ring of [schoolAlley, schoolEast]) {
        const top = Math.max(...ring.map((p) => land(...p))) + 4.4;
        mass(to, land, { ...school, ring, floor: top - 0.45, top }, detail);
      }
    },
    barriers: [
      ...[corner, gallery, court, wing, hall, garden, northEast, terrace, east, south].map(
        (ring) => ({ ring, low: road - 3, high: up(HIGH.gallery) }),
      ),
      ...[corner, hall, south].map((ring) => ({ ring, low: road - 3, high: up(9) })),
      ...[schoolFront, schoolAlley, schoolCourt, schoolEast].map((ring) => ({
        ring,
        low: road - 4,
        high: road + 4.4,
      })),
      { ring: tower, low: foot - 1, high: foot + TALL },
      ...walked.barriers,
    ],
    floors: walked.floors,
    marks: [
      { at: [at[0], foot + 20, at[1]], about: 0 },
      { at: sideOfRing(northEast, 0, up(9), land).at(10, up(4), 0.1), about: 1 },
      { at: [centreOf(court)[0], paved + 1.6, centreOf(court)[1]], about: 2 },
      { at: [centreOf(schoolCourt)[0], road + 2, centreOf(schoolCourt)[1]], about: 3 },
    ],
    views: [
      { eye: [-689, road + 1.7, 200], to: beforePorch(porch, 0) },
      { eye: [-700, road + 19, 300], to: [at[0], foot + 16, at[1]] },
    ],
  };
};

const sideLong = (ring: Point[], i: number) => {
  const [a, b] = [ring[i]!, ring[(i + 1) % ring.length]!];
  return Math.hypot(b[0] - a[0], b[1] - a[1]);
};

/** The point of the second side of a ring that lies opposite a point of its front. */
function across([x, z]: Point, ring: Point[]): Point {
  const [a, b] = [ring[1]!, ring[2]!];
  const [ux, uz] = [b[0] - a[0], b[1] - a[1]];
  const t = ((x - a[0]) * ux + (z - a[1]) * uz) / (ux * ux + uz * uz);
  return [a[0] + ux * t, a[1] + uz * t];
}
