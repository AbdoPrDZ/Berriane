// What a landmark module gives. The modules know nothing of Three.js, so they also work in the background and in tests.

import type { Ground } from "../../core/ground.ts";
import type { House } from "../../core/houses.ts";
import type { Sites } from "../../core/sites.ts";
import type { Floor } from "../../core/walk.ts";
import type { Barrier } from "../../core/walls.ts";
import type { Builder, Place } from "../shapes/builder.ts";
import type { Detail } from "../shapes/masonry.ts";
import type { Board } from "../signs/board.ts";

/** A part of the model that is not certain. */
export interface Mark {
  at: Place;
  /** Which sentence of `uncertain` in the database says why. */
  about: number;
}

/** A good place to look at it from, for the tour and the search. */
export interface View {
  eye: Place;
  to: Place;
}

export interface Model {
  draw: (to: Builder, detail: Detail) => void;
  barriers: Barrier[];
  /** Terraces, slopes and stairs of its own. Everywhere else people walk on the ground of the town. */
  floors?: Floor[];
  /** Boards whose text is known. */
  boards?: Board[];
  marks: Mark[];
  views: View[];
}

/** The houses are there for landmarks that belong to them, like the shops of a street. */
export type Make = (ground: Ground, sites: Sites, houses: House[]) => Model;
