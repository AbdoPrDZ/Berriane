import { useSyncExternalStore } from "react";
import { create } from "zustand";
import { PRESETS, type Preset } from "../core/sun.ts";
import { chosenLanguage, type Language } from "./languages.ts";

export type Level = "base" | "high";

/** What the page remembers until the next visit. */
interface Kept {
  preset: Preset;
  language: Language;
  /** No flights: the view changes at once. Unless the visitor says something, the computer is asked. */
  calm: boolean | undefined;
  /** Names of the landmarks hang over the town. */
  names: boolean;
  /** Somebody who walks sees through their own eyes. */
  ownEyes: boolean;
  /** How fast the mouse turns the view, as a share of the usual speed. */
  mouse: number;
  /** The opening flight was shown. The next visits begin where it ends. */
  flown: boolean;
}

interface Settings extends Kept {
  level: Level;
  /** Whether the visitor chose the level. Otherwise the computer is measured. */
  levelChosen: boolean;
  change: (some: Partial<Kept>) => void;
  setLevel: (level: Level, chosen: boolean) => void;
}

const KEY = "berriane";
/** Slowest and fastest mouse. */
export const MOUSE = [0.25, 2.5] as const;

const read = (): Partial<Kept & { level: Level }> => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "{}") as object;
  } catch {
    return {};
  }
};

const saved = read();
/** The address may ask for a light: ?light=blue */
const asked = new URLSearchParams(location.search).get("light") as Preset;
const isMouse = (value: unknown): value is number =>
  typeof value === "number" && value >= MOUSE[0] && value <= MOUSE[1];

export const useSettings = create<Settings>((set, get) => {
  const save = () => {
    const { preset, language, calm, names, ownEyes, mouse, flown, level, levelChosen } = get();
    const kept = {
      preset,
      language,
      calm,
      names,
      ownEyes,
      mouse,
      flown,
      ...(levelChosen && { level }),
    };
    try {
      localStorage.setItem(KEY, JSON.stringify(kept));
    } catch {
      // Without storage the settings last as long as the page.
    }
  };
  return {
    preset: [asked, saved.preset!].find((one) => PRESETS.includes(one)) ?? "golden",
    language: chosenLanguage(saved.language),
    calm: typeof saved.calm === "boolean" ? saved.calm : undefined,
    names: saved.names !== false,
    ownEyes: saved.ownEyes === true,
    mouse: isMouse(saved.mouse) ? saved.mouse : 1,
    flown: saved.flown === true,
    level: saved.level === "high" ? "high" : "base",
    levelChosen: saved.level === "high" || saved.level === "base",
    change: (some) => {
      set(some);
      save();
    },
    setLevel: (level, levelChosen) => {
      set({ level, levelChosen });
      save();
    },
  };
});

const slow = matchMedia("(prefers-reduced-motion: reduce)");
/** Whether the view may not move by itself. */
export const isCalm = () => useSettings.getState().calm ?? slow.matches;
const watchSlow = (tell: () => void) => {
  slow.addEventListener("change", tell);
  return () => slow.removeEventListener("change", tell);
};
/** The same for a component, which is told when it changes. */
export function useCalm(): boolean {
  const asked = useSyncExternalStore(watchSlow, () => slow.matches);
  return useSettings(({ calm }) => calm) ?? asked;
}
/** Tells when the computer changes its mind about that. */
export const onCalm = (tell: () => void, signal: AbortSignal) =>
  slow.addEventListener("change", tell, { signal });
