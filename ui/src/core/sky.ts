// The sky as light scattered in the air: blue from the air itself, pale and warm from the dust of the desert.
// After S. Hillaire, "A Scalable and Production Ready Sky and Atmosphere Rendering Technique" (2020).

type Rgb = [number, number, number];
type Way = readonly [number, number, number];

/** Kilometres. */
const GROUND = 6371;
const TOP = 6471;
/** The town lies this high. */
const HERE = GROUND + 0.55;

const AIR: Rgb = [0.005802, 0.013558, 0.0331];
const AIR_HIGH = 8;
/** Dust takes more of the blue than of the red. */
const DUST: Rgb = [0.0102, 0.0096, 0.0082];
const DUST_LOST: Rgb = [0.0106, 0.0106, 0.0104];
const DUST_HIGH = 1.5;
const DUST_FORWARD = 0.78;
const OZONE: Rgb = [0.00065, 0.001881, 0.000085];
/** How much light the ground sends back. */
const GROUND_BACK: Rgb = [0.4, 0.31, 0.22];
/** Light of the sun above the air. */
const SUN = 20;
const SUN_COLOUR: Rgb = [1, 0.97, 0.93];

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

const density = (radius: number) => {
  const high = Math.max(0, radius - GROUND);
  return {
    air: Math.exp(-high / AIR_HIGH),
    dust: Math.exp(-high / DUST_HIGH),
    ozone: Math.max(0, 1 - Math.abs(high - 25) / 15),
  };
};

/** Kilometres from a height in a direction to the edge of a ball around the middle of the earth. */
function reach(radius: number, up: number, ball: number): number {
  const half = radius * up;
  const inside = half * half - radius * radius + ball * ball;
  if (inside < 0) return -1;
  const root = Math.sqrt(inside);
  return radius <= ball ? Math.max(0, root - half) : -half - root;
}

const WIDE = 128;
const TALL = 48;

/** How much light comes through the air from space, for each height and direction. */
function makeClear(): Float32Array {
  const table = new Float32Array(WIDE * TALL * 3);
  for (let j = 0; j < TALL; j++)
    for (let i = 0; i < WIDE; i++) {
      const radius = GROUND + (TOP - GROUND) * (j / (TALL - 1)) ** 2;
      const up = fromCell(i / (WIDE - 1));
      const at = (j * WIDE + i) * 3;
      const far = reach(radius, up, TOP);
      const lost: Rgb = [0, 0, 0];
      const steps = 40;
      for (let s = 0; s < steps; s++) {
        const t = ((s + 0.5) / steps) * far;
        const here = density(Math.sqrt(radius * radius + t * t + 2 * radius * t * up));
        for (let c = 0; c < 3; c++)
          lost[c]! +=
            ((AIR[c]! * here.air + DUST_LOST[c]! * here.dust + OZONE[c]! * here.ozone) * far) /
            steps;
      }
      // The earth itself stands in the way, with a soft edge as wide as the sun.
      const horizon = -Math.sqrt(Math.max(0, 1 - (GROUND / radius) ** 2));
      const free = clamp((up - horizon) / 0.009 + 0.5, 0, 1);
      for (let c = 0; c < 3; c++) table[at + c] = Math.exp(-lost[c]!) * free;
    }
  return table;
}

// More cells near the horizon, where the light changes fast.
const toCell = (up: number) => 0.5 + 0.5 * Math.sign(up) * Math.sqrt(Math.abs(up));
const fromCell = (cell: number) => {
  const c = cell * 2 - 1;
  return Math.sign(c) * c * c;
};

let clearTable: Float32Array | undefined;

function clear(radius: number, up: number, out: Rgb): Rgb {
  clearTable ??= makeClear();
  const u = clamp(toCell(up), 0, 1) * (WIDE - 1);
  const v = Math.sqrt(clamp((radius - GROUND) / (TOP - GROUND), 0, 1)) * (TALL - 1);
  const [i, j] = [Math.min(WIDE - 2, Math.floor(u)), Math.min(TALL - 2, Math.floor(v))];
  const [a, b] = [u - i, v - j];
  for (let c = 0; c < 3; c++) {
    const at = (j * WIDE + i) * 3 + c;
    out[c] =
      (clearTable[at]! * (1 - a) + clearTable[at + 3]! * a) * (1 - b) +
      (clearTable[at + WIDE * 3]! * (1 - a) + clearTable[at + WIDE * 3 + 3]! * a) * b;
  }
  return out;
}

/** Light that was scattered more than once, for some heights above the ground. */
function makeAgain(sunUp: number): (radius: number, sun: number, out: Rgb) => Rgb {
  // Follows the way of the sun over the sky, which is enough for one height of the sun.
  const [rows, columns] = [10, 40];
  const table = new Float32Array(rows * columns * 3);
  const spread = 0.3;
  const through: Rgb = [0, 0, 0];
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < columns; i++) {
      const radius = GROUND + 0.01 + (TOP - GROUND - 0.02) * (j / (rows - 1)) ** 2;
      const sun = clamp(sunUp + ((i / (columns - 1)) * 2 - 1) * spread, -1, 1);
      const flat = Math.sqrt(1 - sun * sun);
      const first: Rgb = [0, 0, 0];
      const share: Rgb = [0, 0, 0];
      const ways = 40;
      for (let w = 0; w < ways; w++) {
        const up = 1 - (2 * (w + 0.5)) / ways;
        const turn = w * 2.399963;
        const side = Math.sqrt(1 - up * up);
        const toSun = up * sun + side * Math.cos(turn) * flat;
        const down = reach(radius, up, GROUND);
        const far = up < 0 && down > 0 ? down : reach(radius, up, TOP);
        const left: Rgb = [1, 1, 1];
        const steps = 14;
        for (let s = 0; s < steps; s++) {
          const t = ((s + 0.5) / steps) * far;
          const r = Math.sqrt(radius * radius + t * t + 2 * radius * t * up);
          const here = density(r);
          clear(r, (radius * sun + t * toSun) / r, through);
          for (let c = 0; c < 3; c++) {
            const scattered = AIR[c]! * here.air + DUST[c]! * here.dust;
            const lost = AIR[c]! * here.air + DUST_LOST[c]! * here.dust + OZONE[c]! * here.ozone;
            const kept = Math.exp((-lost * far) / steps);
            const part = (left[c]! * (1 - kept)) / Math.max(lost, 1e-9);
            first[c]! += (scattered * part * through[c]!) / (4 * Math.PI) / ways;
            share[c]! += (scattered * part) / ways;
            left[c]! *= kept;
          }
        }
        if (up < 0 && down > 0) {
          clear(GROUND, sun, through);
          for (let c = 0; c < 3; c++)
            first[c]! +=
              (left[c]! * through[c]! * Math.max(0, sun) * GROUND_BACK[c]!) / Math.PI / ways;
        }
      }
      for (let c = 0; c < 3; c++)
        table[(j * columns + i) * 3 + c] = first[c]! / (1 - Math.min(0.95, share[c]!));
    }
  return (radius, sun, out) => {
    const u = clamp(((sun - sunUp) / spread + 1) / 2, 0, 1) * (columns - 1);
    const v = Math.sqrt(clamp((radius - GROUND) / (TOP - GROUND), 0, 1)) * (rows - 1);
    const [i, j] = [Math.min(columns - 2, Math.floor(u)), Math.min(rows - 2, Math.floor(v))];
    const [a, b] = [u - i, v - j];
    for (let c = 0; c < 3; c++) {
      const at = (j * columns + i) * 3 + c;
      out[c] =
        (table[at]! * (1 - a) + table[at + 3]! * a) * (1 - b) +
        (table[at + columns * 3]! * (1 - a) + table[at + columns * 3 + 3]! * a) * b;
    }
    return out;
  };
}

export const SKY_WIDE = 64;
export const SKY_TALL = 96;

export interface Sky {
  /**
   * The colour of the sky: across from the sun to the point opposite, up from straight down to straight up, with more
   * rows near the horizon.
   */
  picture: Float32Array;
  /** Direct light of the sun at the ground. */
  sun: Rgb;
  /** Light of the sky on a surface in any direction, as nine numbers per colour. */
  round: Float32Array;
  /** Light of the sky on level ground. */
  level: Rgb;
  /** The light the sunlit ground sends back up. */
  back: Rgb;
}

/**
 * `tint` changes the colours of the sky a little, where the calculation misses the look of the real one. `pale` is the
 * share of each colour that turns grey.
 */
export function skyOf(sunWay: Way, tint: Rgb = [1, 1, 1], pale = 0): Sky {
  const sunUp = sunWay[1];
  const again = makeAgain(sunUp);
  const picture = new Float32Array(SKY_WIDE * SKY_TALL * 4);
  const through: Rgb = [0, 0, 0];
  const more: Rgb = [0, 0, 0];
  const sunFlat = Math.sqrt(Math.max(0, 1 - sunUp * sunUp));
  for (let j = 0; j < SKY_TALL; j++) {
    const up = Math.sin(rowHeight(j / (SKY_TALL - 1)));
    const side = Math.sqrt(Math.max(0, 1 - up * up));
    const down = reach(HERE, up, GROUND);
    const far = up < 0 && down > 0 ? down : reach(HERE, up, TOP);
    for (let i = 0; i < SKY_WIDE; i++) {
      const toSun = up * sunUp + side * sunFlat * Math.cos((i / (SKY_WIDE - 1)) * Math.PI);
      const air = (3 / (16 * Math.PI)) * (1 + toSun * toSun);
      const g = DUST_FORWARD;
      const dust =
        ((3 / (8 * Math.PI)) * (1 - g * g) * (1 + toSun * toSun)) /
        ((2 + g * g) * (1 + g * g - 2 * g * toSun) ** 1.5);
      const left: Rgb = [1, 1, 1];
      const light: Rgb = [0, 0, 0];
      const steps = 32;
      for (let s = 0; s < steps; s++) {
        // Short steps near, long ones far away.
        const [t0, t1] = [(s / steps) ** 2 * far, ((s + 1) / steps) ** 2 * far];
        const t = (t0 + t1) / 2;
        const r = Math.sqrt(HERE * HERE + t * t + 2 * HERE * t * up);
        const here = density(r);
        const sun = (HERE * sunUp + t * toSun) / r;
        clear(r, sun, through);
        again(r, sun, more);
        for (let c = 0; c < 3; c++) {
          const byAir = AIR[c]! * here.air;
          const byDust = DUST[c]! * here.dust;
          const lost = byAir + DUST_LOST[c]! * here.dust + OZONE[c]! * here.ozone;
          const kept = Math.exp(-lost * (t1 - t0));
          const part = (left[c]! * (1 - kept)) / Math.max(lost, 1e-9);
          light[c]! +=
            part * ((byAir * air + byDust * dust) * through[c]! + (byAir + byDust) * more[c]!);
          left[c]! *= kept;
        }
      }
      const at = (j * SKY_WIDE + i) * 4;
      const colour = light.map((value, c) => value * SUN * SUN_COLOUR[c]! * tint[c]!) as Rgb;
      const grey = 0.3 * colour[0] + 0.6 * colour[1] + 0.1 * colour[2];
      for (let c = 0; c < 3; c++) picture[at + c] = colour[c]! * (1 - pale) + grey * pale;
      picture[at + 3] = 1;
    }
  }
  clear(HERE, sunUp, through);
  const sun = through.map((value, c) => value * SUN * SUN_COLOUR[c]!) as Rgb;
  return { picture, sun, ...gather(picture, sunWay, sun) };
}

/** Rows of the picture: from straight down to straight up, close together near the horizon. */
const rowHeight = (row: number) => {
  const r = row * 2 - 1;
  return Math.sign(r) * r * r * (Math.PI / 2);
};

/** The colour of the sky in a direction, from the picture. */
export function lookUp(picture: Float32Array, [x, y, z]: Way, sunWay: Way): Rgb {
  const height = Math.asin(clamp(y, -1, 1));
  const row = 0.5 + 0.5 * Math.sign(height) * Math.sqrt(Math.abs(height) / (Math.PI / 2));
  const flat = Math.hypot(x, z) * Math.hypot(sunWay[0], sunWay[2]);
  const turn = flat < 1e-6 ? 0 : Math.acos(clamp((x * sunWay[0] + z * sunWay[2]) / flat, -1, 1));
  const i = Math.round((turn / Math.PI) * (SKY_WIDE - 1));
  const j = Math.round(row * (SKY_TALL - 1));
  const at = (j * SKY_WIDE + i) * 4;
  return [picture[at]!, picture[at + 1]!, picture[at + 2]!];
}

/** Adds up the light of the whole sky, for surfaces in every direction. */
function gather(
  picture: Float32Array,
  sunWay: Way,
  sun: Rgb,
): Pick<Sky, "round" | "level" | "back"> {
  const round = new Float32Array(27);
  const level: Rgb = [0, 0, 0];
  const ways = 4096;
  for (let w = 0; w < ways; w++) {
    const y = 1 - (w + 0.5) / ways;
    const side = Math.sqrt(1 - y * y);
    const turn = w * 2.399963;
    const [x, z] = [side * Math.cos(turn), side * Math.sin(turn)];
    const colour = lookUp(picture, [x, y, z], sunWay);
    const basis = [
      0.282095,
      0.488603 * y,
      0.488603 * z,
      0.488603 * x,
      1.092548 * x * y,
      1.092548 * y * z,
      0.315392 * (3 * z * z - 1),
      1.092548 * x * z,
      0.546274 * (x * x - y * y),
    ];
    const area = (2 * Math.PI) / ways;
    for (let c = 0; c < 3; c++) {
      level[c]! += colour[c]! * y * area;
      basis.forEach((value, b) => (round[b * 3 + c]! += colour[c]! * value * area));
    }
  }
  // Light from half of the sky falls on each surface, weighted with its angle.
  const weight = [
    Math.PI,
    2.094395,
    2.094395,
    2.094395,
    0.785398,
    0.785398,
    0.785398,
    0.785398,
    0.785398,
  ];
  for (let b = 0; b < 9; b++) for (let c = 0; c < 3; c++) round[b * 3 + c]! *= weight[b]!;
  const back = level.map(
    (value, c) => (value + sun[c]! * Math.max(0, sunWay[1])) * GROUND_BACK[c]!,
  ) as Rgb;
  return { round, level, back };
}
