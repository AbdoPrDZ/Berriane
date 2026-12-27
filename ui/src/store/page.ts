import { create } from "zustand";
import type { Ground } from "../core/ground.ts";
import type { Landmark, LandmarkFile, StreetFile, Views } from "../data/schemas.ts";

/** What the panel at the side shows. */
export type Panel = "places" | "evidence" | "settings" | "about" | { landmark: string };

interface Page {
  panel: Panel | undefined;
  map: boolean;
  /** What was typed into the search. */
  asked: string;
  /** The uncertain part of a landmark whose mark was pressed. */
  doubt: number | undefined;
  /** The town is coloured by where its shapes come from. */
  coloured: boolean;
  /** The landmarks, as soon as they are loaded. */
  facts: LandmarkFile | undefined;
  /** The opening flight and the best views. `null` when they could not be loaded. */
  views: Views | null | undefined;
  /** The ground and the streets, for the map and for the mouse. */
  land: { ground: Ground; streets: StreetFile } | undefined;
  open: (panel: Panel) => void;
  close: () => void;
}

export const usePage = create<Page>((set) => ({
  panel: undefined,
  map: innerWidth >= 900 && innerHeight >= 620,
  asked: "",
  doubt: undefined,
  coloured: false,
  facts: undefined,
  views: undefined,
  land: undefined,
  open: (panel) => {
    // Whoever wants to read needs an arrow on the screen.
    if (document.pointerLockElement) document.exitPointerLock();
    set({ panel, doubt: undefined });
  },
  close: () => set({ panel: undefined }),
}));

export const chosenIn = (panel: Panel | undefined) =>
  typeof panel === "object" ? panel.landmark : undefined;
export const landmarkOf = (facts: LandmarkFile | undefined, id: string | undefined) =>
  facts?.landmarks.find((one): one is Landmark => one.id === id);
