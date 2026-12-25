// Where the houses outside the ksar have windows, doors and shops. A wall is divided into bays, each storey of a bay has at most
// one opening, and its kind follows from the number of the bay. From far away the graphics card draws them on flat walls,
// close by they are built. Both use the table below, so nothing changes its place when somebody comes nearer.

import { colour, type Colour } from "../../shapes/builder.ts";

/** Metres of wall for one opening. Walls are measured so that a whole number of bays fits. */
export const BAY = 2.7;

/** What a wall looks at. */
export const SIDE = { back: 0, street: 1, road: 2, hall: 3 } as const;
export type Side = (typeof SIDE)[keyof typeof SIDE];

export const KIND = {
  none: 0,
  shutters: 1,
  glass: 2,
  small: 3,
  door: 4,
  gate: 5,
  shop: 6,
} as const;
type Kind = keyof typeof KIND;

/**
 * How often something is in a bay: up to which share of all bays. The videos of the main roads show a shop or a gate in nearly
 * every bay beside a road, small barred windows beside quiet streets, and a regular row of windows upstairs.
 */
const SHARES: Record<keyof typeof SIDE, { ground: [Kind, number][]; upper: [Kind, number][] }> = {
  back: {
    ground: [["small", 0.18]],
    upper: [
      ["shutters", 0.2],
      ["glass", 0.36],
      ["small", 0.5],
    ],
  },
  street: {
    ground: [
      ["door", 0.16],
      ["gate", 0.3],
      ["glass", 0.46],
      ["small", 0.62],
    ],
    upper: [
      ["shutters", 0.4],
      ["glass", 0.76],
      ["small", 0.86],
    ],
  },
  road: {
    ground: [
      ["shop", 0.5],
      ["gate", 0.68],
      ["door", 0.82],
      ["glass", 0.9],
    ],
    upper: [
      ["shutters", 0.46],
      ["glass", 0.9],
      ["small", 0.95],
    ],
  },
  hall: {
    ground: [
      ["gate", 0.06],
      ["glass", 0.8],
    ],
    upper: [["glass", 0.88]],
  },
};

/** Metres: width, lower and upper edge above the floor. */
const SIZES: Record<Exclude<Kind, "none">, [wide: number, low: number, high: number]> = {
  shutters: [1.05, 0.95, 2.2],
  glass: [1.05, 0.95, 2.15],
  small: [0.5, 1.65, 2.2],
  door: [1.05, -4, 2.12],
  gate: [2.05, -4, 2.45],
  shop: [2.2, -4, 2.6],
};
/** Windows beside a street begin above the eyes of somebody who passes. */
const RAISED = 0.45;

/** Houses are of five kinds: how wide and how high their windows are, the colour of their wood, and the painted foot of their walls. */
export const VARIANTS = [
  { wide: 0.9, tall: 0.92, wood: "#7d5f47", foot: 0, paint: "#8f8a83" },
  { wide: 1, tall: 1, wood: "#8b9296", foot: 1.15, paint: "#9a958c" },
  { wide: 1.12, tall: 1, wood: "#c9c2b2", foot: 0, paint: "#b9ab98" },
  { wide: 0.86, tall: 1.12, wood: "#6d8c9e", foot: 1.3, paint: "#a8a79f" },
  { wide: 1.25, tall: 0.96, wood: "#6b5140", foot: 0.95, paint: "#8a6b57" },
] as const;
/** Doors, gates and roller shutters of sheet metal. */
export const METALS = [
  "#8fa9b8",
  "#6f94a6",
  "#5b7a68",
  "#8d9294",
  "#c4c0b4",
  "#70503d",
  "#8a5a50",
  "#a8a59c",
];
const DARK = "#2b2521";

export interface Hole {
  kind: Kind;
  wide: number;
  /** Metres above the floor of its storey. */
  low: number;
  high: number;
  /** From 0 to 1, for its colour and other small things. */
  lot: number;
}

/** Four numbers from 0 to 1 that belong to a bay. The graphics card works out the same ones. */
export function lotsOf(bay: number, storey: number, variant: number): number[] {
  let h =
    Math.imul(bay, 73856093) ^ Math.imul(storey + 1, 19349663) ^ Math.imul(variant + 1, 83492791);
  h = Math.imul(h ^ (h >>> 13), 1540483477);
  h ^= h >>> 15;
  return [0, 8, 16, 24].map((k) => ((h >>> k) & 255) / 256);
}

const sideName = (side: Side) =>
  (Object.keys(SIDE) as (keyof typeof SIDE)[]).find((name) => SIDE[name] === side)!;

export function holeAt(bay: number, storey: number, side: Side, variant: number): Hole | undefined {
  const [lot, , , other] = lotsOf(bay, storey, variant);
  const shares = SHARES[sideName(side)][storey ? "upper" : "ground"];
  const kind = shares.find(([, until]) => lot! < until)?.[0];
  if (!kind || kind === "none") return undefined;
  let [wide, low, high] = SIZES[kind];
  if (kind === "shutters" || kind === "glass") {
    const { wide: w, tall } = VARIANTS[variant]!;
    if (!storey) [low, high] = [low + RAISED, high + RAISED * 0.4];
    wide *= w;
    high = low + (high - low) * tall;
  }
  return { kind, wide, low, high, lot: other! };
}

/** The metal of a door, gate or shop. */
export const metalOf = (lot: number): Colour => colour(METALS[Math.floor(lot * METALS.length)]!);

/** Levels, side and variant in one number up to 79, for the corners of a wall. */
export const styleOf = (levels: number, side: Side, variant: number) =>
  levels - 1 + side * 4 + variant * 16;

const real = (value: number) => value.toFixed(4);
const light = (hex: string) =>
  `vec3(${colour(hex)
    .map((v) => real(v ** 2.2))
    .join(", ")})`;
const list = (type: string, values: string[]) => `${type}[${values.length}](${values.join(", ")})`;

/** The same for the graphics card. */
export const BAYS = /* glsl */ `
const vec3 WOODS[5] = ${list(
  "vec3",
  VARIANTS.map(({ wood }) => light(wood)),
)};
const vec4 FEET[5] = ${list(
  "vec4",
  VARIANTS.map(({ foot, paint }) => `vec4(${light(paint)}, ${real(foot)})`),
)};
const vec2 WINDOWS[5] = ${list(
  "vec2",
  VARIANTS.map(({ wide, tall }) => `vec2(${real(wide)}, ${real(tall)})`),
)};
const vec3 METALS[${METALS.length}] = ${list("vec3", METALS.map(light))};
const vec3 DARK = ${light(DARK)};
struct Hole { int kind; vec3 size; float lot; };
Hole holeAt(int bay, int storey, int side, int variant) {
  uint h = uint(bay) * 73856093u ^ uint(storey + 1) * 19349663u ^ uint(variant + 1) * 83492791u;
  h = (h ^ (h >> 13)) * 1540483477u;
  h ^= h >> 15;
  float lot = float(h & 255u) / 256.0;
  int kind = 0;
${Object.entries(SHARES)
  .flatMap(([side, { ground, upper }]) =>
    ([ground, upper] as const).map(
      (shares, up) =>
        `  ${side === "back" && !up ? "" : "else "}if (side == ${SIDE[side as keyof typeof SIDE]} && ${up ? "storey > 0" : "storey == 0"}) kind = ${shares
          .map(([kind, until]) => `lot < ${real(until)} ? ${KIND[kind]} : `)
          .join("")}0;`,
    ),
  )
  .join("\n")}
  vec3 size = ${Object.entries(SIZES)
    .map(([kind, size]) => `kind == ${KIND[kind as Kind]} ? vec3(${size.map(real).join(", ")}) : `)
    .join("\n    ")}vec3(0.0);
  if (kind == ${KIND.shutters} || kind == ${KIND.glass}) {
    if (storey == 0) size.yz += vec2(${real(RAISED)}, ${real(RAISED * 0.4)});
    size.x *= WINDOWS[variant].x;
    size.z = size.y + (size.z - size.y) * WINDOWS[variant].y;
  }
  return Hole(kind, size, float((h >> 24) & 255u) / 256.0);
}
`;
