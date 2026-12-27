// Finds a position in what somebody pasted: numbers, or a link of a map. The page and the server both use it.

export interface Position {
  lat: number;
  lon: number;
}

const NUMBER = String.raw`(-?\d{1,3}(?:\.\d+)?)`;
/** From the most exact to the least. In a link of Google, `!3d!4d` is the place itself, and `@` only the middle of the picture. */
const IN_LINKS = [
  new RegExp(`!3d${NUMBER}!4d${NUMBER}`),
  new RegExp(
    String.raw`[?&](?:q|query|ll|sll|destination|daddr|center|mlat)=(?:loc:)?${NUMBER}(?:,|&mlon=)\s*${NUMBER}`,
  ),
  new RegExp(`/(?:search|place|dir)/(?:[^/@]*/)*${NUMBER},\\+?\\s*${NUMBER}`),
  new RegExp(`@${NUMBER},${NUMBER}`),
  new RegExp(String.raw`#map=\d+/${NUMBER}/${NUMBER}`),
  new RegExp(`geo:${NUMBER},${NUMBER}`),
];

const real = (lat: number, lon: number): Position | undefined =>
  Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180
    ? { lat, lon }
    : undefined;

/** `32°49'48.0"N 3°45'54.0"E`, as Google writes it, too. */
function inDegrees(text: string): Position | undefined {
  const parts = [
    ...text.matchAll(
      /(\d{1,3}(?:\.\d+)?)\s*°\s*(?:(\d{1,2}(?:\.\d+)?)\s*['′’]\s*)?(?:(\d{1,2}(?:\.\d+)?)\s*(?:["″”]|'')\s*)?([NSEWO])/gi,
    ),
  ].map(([, degrees, minutes = "0", seconds = "0", wind]) => ({
    value: Number(degrees) + Number(minutes) / 60 + Number(seconds) / 3600,
    wind: wind!.toUpperCase(),
  }));
  const lat = parts.find(({ wind }) => /[NS]/.test(wind));
  // "O" is west in French.
  const lon = parts.find(({ wind }) => /[EWO]/.test(wind));
  if (!lat || !lon) return undefined;
  return real(lat.wind === "S" ? -lat.value : lat.value, lon.wind === "E" ? lon.value : -lon.value);
}

export function positionIn(given: string): Position | undefined {
  // Arabic numbers and commas, and links whose signs are written as %2C.
  let text = given
    .trim()
    .replace(/[٠-٩]/g, (one) => String(one.charCodeAt(0) - 0x660))
    .replace(/٫/g, ".")
    .replace(/[،؛]/g, ",");
  for (let i = 0; i < 2; i++)
    try {
      text = decodeURIComponent(text);
    } catch {
      break;
    }
  for (const form of IN_LINKS) {
    const [, lat, lon] = form.exec(text) ?? [];
    if (lat && lon) return real(Number(lat), Number(lon));
  }
  const [, lat, lon] =
    new RegExp(`^[(\\[]?\\s*${NUMBER}\\s*[,;\\s]\\s*${NUMBER}\\s*[)\\]]?$`).exec(text) ?? [];
  return lat && lon ? real(Number(lat), Number(lon)) : inDegrees(text);
}

/** The short links that telephones share. They hold no position, but lead to a link that does. */
export function shortLink(given: string): URL | undefined {
  const [found] = /https:\/\/(?:maps\.app\.goo\.gl|goo\.gl\/maps)\/[\w-]+/.exec(given) ?? [];
  return found ? new URL(found) : undefined;
}
