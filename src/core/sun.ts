// Where the sun stands. After the formulas of the NOAA Solar Calculator.

import { toDegrees } from "./place.ts";

const RAD = Math.PI / 180;

export interface Sun {
  /** Degrees above the horizon, as seen through the air. */
  height: number;
  /** Degrees from north towards east. */
  azimuth: number;
}

/** `hour` is the local time of Algeria, one hour ahead of UTC in all months. */
export function sunAt(
  year: number,
  month: number,
  day: number,
  hour: number,
  { lat, lon }: { lat: number; lon: number } = toDegrees({ x: 0, z: 0 }),
): Sun {
  const days = Date.UTC(year, month - 1, day) / 86_400_000 + 2440587.5 + (hour - 1) / 24;
  const t = (days - 2451545) / 36525;
  const mean = 280.46646 + t * (36000.76983 + t * 0.0003032);
  const m = (357.52911 + t * (35999.05029 - 0.0001537 * t)) * RAD;
  const off = 0.016708634 - t * (0.000042037 + 0.0000001267 * t);
  const centre =
    Math.sin(m) * (1.914602 - t * (0.004817 + 0.000014 * t)) +
    Math.sin(2 * m) * (0.019993 - 0.000101 * t) +
    Math.sin(3 * m) * 0.000289;
  const node = (125.04 - 1934.136 * t) * RAD;
  const long = (mean + centre - 0.00569 - 0.00478 * Math.sin(node)) * RAD;
  const tilt =
    (23 + (26 + (21.448 - t * (46.815 + t * (0.00059 - t * 0.001813))) / 60) / 60) * RAD +
    0.00256 * RAD * Math.cos(node);
  const declination = Math.asin(Math.sin(tilt) * Math.sin(long));
  const y = Math.tan(tilt / 2) ** 2;
  const l = mean * RAD;
  /** Minutes between the sun and the clock. */
  const equation =
    (4 / RAD) *
    (y * Math.sin(2 * l) -
      2 * off * Math.sin(m) +
      4 * off * y * Math.sin(m) * Math.cos(2 * l) -
      0.5 * y * y * Math.sin(4 * l) -
      1.25 * off * off * Math.sin(2 * m));
  const angle = (((hour - 1) * 60 + equation + 4 * lon) / 4 - 180) * RAD;
  const at = lat * RAD;
  const up =
    Math.sin(at) * Math.sin(declination) + Math.cos(at) * Math.cos(declination) * Math.cos(angle);
  const height = Math.asin(Math.min(1, Math.max(-1, up)));
  const azimuth = Math.atan2(
    -Math.cos(declination) * Math.sin(angle),
    Math.sin(declination) * Math.cos(at) - Math.cos(declination) * Math.cos(angle) * Math.sin(at),
  );
  return { height: height / RAD + bend(height / RAD), azimuth: (azimuth / RAD + 360) % 360 };
}

/** How much the air lifts the sun, in degrees. */
function bend(height: number): number {
  if (height > 85) return 0;
  const tan = Math.tan(height * RAD);
  if (height > 5) return (58.1 / tan - 0.07 / tan ** 3 + 0.000086 / tan ** 5) / 3600;
  if (height > -0.575)
    return (
      (1735 + height * (-518.2 + height * (103.4 + height * (-12.79 + height * 0.711)))) / 3600
    );
  return -20.774 / tan / 3600;
}

/** The direction towards the sun: x east, y up, z south. */
export function towards({ height, azimuth }: Sun): [number, number, number] {
  const flat = Math.cos(height * RAD);
  return [Math.sin(azimuth * RAD) * flat, Math.sin(height * RAD), -Math.cos(azimuth * RAD) * flat];
}

export const PRESETS = ["golden", "midday", "sunset", "blue"] as const;
export type Preset = (typeof PRESETS)[number];

/** The day of the panorama of 2018. */
const DAY = [2018, 5, 3] as const;
/**
 * Midday is a late morning in October. In May the sun stands so high at noon that walls get almost no light, and
 * everything looks flat.
 */
const NOON = [2018, 10, 20, 11.5] as const;
/** Height of the sun in the evening. */
const EVENING = { golden: 10, sunset: 1.4, blue: -5 };

export function sunOf(preset: Preset): Sun {
  if (preset === "midday") return sunAt(...NOON);
  let [early, late] = [13, 21];
  for (let i = 0; i < 40; i++) {
    const middle = (early + late) / 2;
    if (sunAt(...DAY, middle).height > EVENING[preset]) early = middle;
    else late = middle;
  }
  return sunAt(...DAY, early);
}
