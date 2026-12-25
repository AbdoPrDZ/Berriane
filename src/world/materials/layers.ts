/** The grain of every surface. All of them lie in one picture with many layers, in this order. */
export const LAYERS = [
  // `size` is how many metres one picture covers, `deep` how strongly its relief is drawn.
  { name: "render", from: "PaintedPlaster017", size: 2.4, deep: 0.9 },
  { name: "worn", from: "Plaster007", size: 3.1, deep: 0.8 },
  { name: "stone", from: "rock_wall_06", size: 2, deep: 1 },
  { name: "soil", from: "Ground079S", size: 3.2, deep: 0.9 },
  { name: "stony", from: "Ground081", size: 3.1, deep: 1 },
  { name: "rock", from: "Rock061", size: 5.5, deep: 1.1 },
  { name: "sand", from: "Ground093C", size: 3.6, deep: 0.7 },
  { name: "paving", from: "PavingStones070", size: 2.6, deep: 0.9 },
  { name: "asphalt", from: "Asphalt031", size: 3.4, deep: 0.6 },
  { name: "wood", from: "Planks023A", size: 1.5, deep: 0.9 },
  { name: "tiles", from: "Tiles133A", size: 1.1, deep: 0.5 },
  { name: "metal", from: "Metal049A", size: 1.8, deep: 0.4 },
] as const;

/** Glass has no grain, only the sky in it. */
export type Layer = (typeof LAYERS)[number]["name"] | "glass";
export const LAYER = Object.fromEntries(
  [...LAYERS.map(({ name }) => name), "glass"].map((name, i) => [name, i]),
) as Record<Layer, number>;
/** Points along one side of a layer, for each quality level. */
export const SIDES = { base: 512, high: 1024 };
