import { useEffect, useState } from "react";
import { toDegrees } from "../../core/place.ts";
import { readQuarters } from "../../core/houses.ts";
import type { Sites } from "../../core/sites.ts";
import { loadBytes } from "../../data/bytes.ts";
import {
  fileAddress,
  loadFacts,
  loadGround,
  loadHouses,
  loadJson,
  loadStreets,
} from "../../data/load.ts";
import type { Contribution } from "../../data/contribution.ts";
import type { LandmarkFile, StreetFile } from "../../data/schemas.ts";
import type { Known, Spot } from "../../data/spot.ts";
import type { Full } from "../../store/languages.ts";
import { useAllTexts, useTexts } from "../../store/texts.ts";

export interface TownFiles extends Known {
  streets: StreetFile;
}

async function loadTown(): Promise<TownFiles> {
  const [facts, sites, houses, outside, ground, streets] = await Promise.all([
    loadFacts(),
    loadJson<Sites>("sites.json"),
    loadHouses(),
    loadBytes(fileAddress("quarters.bin")).then(readQuarters),
    loadGround(),
    loadStreets(),
  ]);
  return { landmarks: facts.landmarks, sites, houses: [...houses, ...outside], ground, streets };
}

let town: Promise<TownFiles> | undefined;
/** What is known about the town, once for the whole page. If it does not come, the page says so as a whole. */
export function useTown(): TownFiles | undefined {
  const [found, setFound] = useState<TownFiles>();
  const [failed, setFailed] = useState<Error>();
  useEffect(() => {
    (town ??= loadTown()).then(setFound, (error: unknown) => {
      town = undefined;
      setFailed(error instanceof Error ? error : new Error(String(error)));
    });
  }, []);
  if (failed) throw failed;
  return found;
}

/** The landmarks alone, for lists of what was sent. */
export function useLandmarks(): LandmarkFile["landmarks"] {
  const [found, setFound] = useState<LandmarkFile["landmarks"]>([]);
  useEffect(() => {
    loadFacts().then(
      ({ landmarks }) => setFound(landmarks),
      (error: unknown) => console.warn(error),
    );
  }, []);
  return found;
}

/** What a place is called: a landmark by its name, everything else by its degrees. */
export function usePlaceName(landmarks: readonly LandmarkFile["landmarks"][number][]) {
  const words = useAllTexts().contribute;
  const language = useTexts(({ language }) => language) as Full;
  return (
    landmark: string | null | undefined,
    at: readonly [number, number] | null,
    isHouse = false,
  ) => {
    if (landmark) return landmarks.find(({ id }) => id === landmark)?.name[language] ?? landmark;
    const { lat, lon } = toDegrees({ x: at?.[0] ?? 0, z: at?.[1] ?? 0 });
    // Numbers keep their order between Arabic words.
    const said = `⁦${lat.toFixed(5)}, ${lon.toFixed(5)}⁩`;
    return words[isHouse ? "house" : "spot"].replace("{at}", said);
  };
}
/** The same for everything somebody sent. Several buildings are counted, and `Given` names each of them. */
export function useGivenName(landmarks: readonly LandmarkFile["landmarks"][number][]) {
  const { together } = useAllTexts().contribute;
  const placeName = usePlaceName(landmarks);
  return ({ landmark, at, buildings }: Pick<Contribution, "landmark" | "at" | "buildings">) =>
    buildings.length ? together.replace("{n}", String(buildings.length)) : placeName(landmark, at);
}
export const isHouse = ({ landmark, parts }: Spot) => !landmark && parts.length > 0;
