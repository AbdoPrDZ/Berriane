// Weaves the patterns of the site, knot by knot, after carpets of the M'zab with a white ground: the ground repeats in all directions, the
// border from side to side.
//   node scripts/zarbiya.ts
// The signs are drawn anew for this project. No photograph of a carpet is part of them.

import { CREDITS, publish } from "./lib/files.ts";

/** One letter for each colour of the wool. A dot leaves what lies under it. */
const WOOL = {
  w: "#f8f2e4",
  k: "#241c1a",
  r: "#a3182b",
  g: "#47681f",
  o: "#c6861f",
} as const;
type Knot = keyof typeof WOOL;

class Loom {
  readonly wide: number;
  readonly high: number;
  readonly knots: Knot[][];
  constructor(wide: number, high: number) {
    this.wide = wide;
    this.high = high;
    this.knots = Array.from({ length: high }, () => Array<Knot>(wide).fill("w"));
  }
  put(x: number, y: number, knot: Knot) {
    const row = this.knots[y];
    if (row) row[((x % this.wide) + this.wide) % this.wide] = knot;
  }
  stripe(y: number, high: number, knot: Knot) {
    for (let j = y; j < y + high; j++) for (let x = 0; x < this.wide; x++) this.put(x, j, knot);
  }
  /** A sign with its middle at `x`. `#` is the first colour, `+` the second. */
  sign(x: number, y: number, rows: readonly string[], first: Knot, second: Knot = first) {
    rows.forEach((row, j) =>
      [...row].forEach((one, i) => {
        if (one === "#" || one === "+")
          this.put(x - Math.floor(row.length / 2) + i, y + j, one === "#" ? first : second);
      }),
    );
  }
  svg() {
    // Neighbours of one colour become one stroke, which keeps the file small.
    const paths = Object.fromEntries(Object.keys(WOOL).map((one) => [one, ""])) as Record<
      Knot,
      string
    >;
    this.knots.forEach((row, y) => {
      for (let x = 0; x < row.length;) {
        let end = x;
        while (row[end] === row[x]) end++;
        if (row[x] !== "w") paths[row[x]!] += `M${x} ${y}h${end - x}v1h${x - end}z`;
        x = end;
      }
    });
    const drawn = Object.entries(paths)
      .filter(([, path]) => path)
      .map(([one, path]) => `<path fill="${WOOL[one as Knot]}" d="${path}"/>`)
      .join("");
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${this.wide * 3}" height="${this.high * 3}" viewBox="0 0 ${this.wide} ${this.high}" shape-rendering="crispEdges"><path fill="${WOOL.w}" d="M0 0h${this.wide}v${this.high}H0z"/>${drawn}</svg>`;
  }
}

const STAR = ["#..#..#", ".#.#.#.", "..###..", "##.+.##", "..###..", ".#.#.#.", "#..#..#"];
const EYE = ["..#.#..", ".#####.", "##.+.##", ".#####.", "..#.#.."];
const GRAIN = ["..#..", ".###.", "..#.."];
const DIAMOND = [
  "....#....",
  "...###...",
  "..##+##..",
  ".##+++##.",
  "##++#++##",
  ".##+++##.",
  "..##+##..",
  "...###...",
  "....#....",
];
/** The comb that beats the threads down. */
const COMB = [
  "###########",
  "#.#.#.#.#.#",
  "#.#.#.#.#.#",
  "###########",
  "#.#.#.#.#.#",
  "#.#.#.#.#.#",
  "#.#.#.#.#.#",
];
const COMBS = [...COMB, ...COMB, ...COMB, "###########"].concat(
  ".#########.",
  "..#######..",
  "...#####...",
  "....###....",
  ".....#.....",
);
const BRANCH = Array.from({ length: 9 }, () => ["#...#...#", ".#..#..#.", "..#.#.#..", "...###..."])
  .flat()
  .slice(0, 27);
const SPINDLE = [
  "#.#.#",
  "#.#.#",
  ".###.",
  "..#..",
  "..#..",
  ".#+#.",
  "#+++#",
  ".#+#.",
  "..#..",
  "..#..",
  "..#..",
  ".#+#.",
  "#+++#",
  "#+++#",
  "#+++#",
  ".#+#.",
  "..#..",
  "..#..",
  "..#..",
  ".#+#.",
  "#+++#",
  ".#+#.",
  "..#..",
  "..#..",
  ".###.",
  "#.#.#",
  "#.#.#",
];
/** The loom itself: two posts, two beams, and crosses between them. */
const LOOM = [
  "#.#.#.................#.#.#",
  "#.#.#.................#.#.#",
  ".###...................###.",
  "..#.....................#..",
  "..#.....................#..",
  "#########################..".padEnd(27, "."),
  "..#.....................#..",
  "..#..+.....+...+.....+..#..",
  "..#...+...+.....+...+...#..",
  "..#....+.+..###..+.+....#..",
  "..#.....+..##+##..+.....#..",
  "..#....+++.#+++#.+++....#..",
  "..#..+++++##+#+##+++++..#..",
  "..#....+++.#+++#.+++....#..",
  "..#.....+..##+##..+.....#..",
  "..#....+.+..###..+.+....#..",
  "..#...+...+.....+...+...#..",
  "..#..+.....+...+.....+..#..",
  "..#.....................#..",
  "..#######################..",
  "..#.....................#..",
  "..#.....................#..",
  "..#.....................#..",
  ".###...................###.",
  "#.#.#.................#.#.#",
  "#.#.#.................#.#.#",
  "#.#.#.................#.#.#",
].map((row) => row.replace(/^#{25}\.\.$/, "..#######################.."));

const WIDE = 128;

/** Red, green, ochre around a black band with crosses of single white knots. */
function band(loom: Loom, y: number): number {
  const stripes: [number, Knot][] = [
    [3, "r"],
    [2, "g"],
    [3, "o"],
  ];
  let at = y;
  for (const [high, knot] of stripes) {
    loom.stripe(at, high, knot);
    at += high;
  }
  const HIGH = 15;
  loom.stripe(at, HIGH, "k");
  for (let x = 0; x < loom.wide; x += 32) {
    // Two crosses beside each other, then a column of ochre knots.
    for (const middle of [x + 6, x + 18])
      for (let k = -5; k <= 5; k++) {
        loom.put(middle + k, at + 7 + k, "w");
        loom.put(middle + k, at + 7 - k, "w");
        if (Math.abs(k) > 1 && Math.abs(k) < 5) {
          loom.put(middle + k, at + 7, "o");
        }
      }
    for (let j = 2; j < HIGH - 2; j += 2)
      for (const i of [26, 28]) loom.put(x + i, at + j, j % 4 ? "o" : "w");
  }
  at += HIGH;
  for (const [high, knot] of stripes.toReversed()) {
    loom.stripe(at, high, knot);
    at += high;
  }
  return at;
}

/** A thin black line with grains above and below it. */
function line(loom: Loom, y: number, first: number) {
  loom.stripe(y, 2, "k");
  const knots: Knot[] = ["o", "r", "g", "k"];
  for (let i = 0; i < 8; i++) loom.sign(i * 16 + 8, first, GRAIN, knots[i % 4]!);
}

function ground(): Loom {
  // 31 for each band, 47 for the signs, 21 for the row of eyes.
  const loom = new Loom(WIDE, 31 + 57 + 31 + 23);
  let y = band(loom, 0);
  line(loom, y + 3, y + 7);
  const signs = y + 15;
  loom.sign(16, signs, COMBS, "k");
  loom.sign(32, signs, SPINDLE, "o", "r");
  for (let i = 0; i < 3; i++) loom.sign(45, signs + i * 9, DIAMOND, "r", "w");
  loom.sign(58, signs, BRANCH, "g");
  loom.sign(80, signs, LOOM, "k", "o");
  loom.sign(102, signs, BRANCH, "o");
  for (let i = 0; i < 3; i++) loom.sign(115, signs + i * 9, DIAMOND, i % 2 ? "g" : "k", "w");
  const stars: Knot[] = ["r", "k", "g", "o"];
  y += 57;
  for (let i = 0; i < 8; i++) loom.sign(i * 16, y - 12, EYE, stars[i % 4]!, "w");
  loom.stripe(y - 4, 2, "k");
  y = band(loom, y);
  for (let i = 0; i < 8; i++) loom.sign(i * 16 + 8, y + 8, STAR, stars[(i + 1) % 4]!, "w");
  return loom;
}

function border(): Loom {
  const loom = new Loom(32, 31);
  band(loom, 0);
  return loom;
}

const about = { credits: [CREDITS.project], from: [] };
publish("zarbiya.svg", ground().svg(), {
  title: "Pattern after white carpets of the M'zab",
  ...about,
});
publish("zarbiya-border.svg", border().svg(), {
  title: "Border after white carpets of the M'zab",
  ...about,
});
