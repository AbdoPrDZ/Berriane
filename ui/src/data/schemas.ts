import { z } from "zod";

const text = z.string().trim().min(1);

/** `data/assets.json`: where every file of `public/assets/` comes from. */
export const assetRecords = z.strictObject({
  about: text,
  files: z.array(
    z.strictObject({
      /** Inside `public/assets/`. */
      file: text,
      title: text,
      credits: z.array(z.strictObject({ author: text, source: text, licence: text })).min(1),
      /** The files of `assets/download/` it was made from. Empty when this project made it alone. */
      from: z.array(text),
      /** What was changed. Some licences ask for it. */
      changes: text.optional(),
    }),
  ),
});
export type AssetRecords = z.infer<typeof assetRecords>;

/** `data/reference-only.json`: the downloads that may be looked at, but never published. */
export const referenceOnly = z.strictObject({
  about: text,
  files: z.array(
    z.strictObject({
      /** Inside `assets/download/`. */
      path: text,
      bytes: z.int().positive(),
      sha256: z.string().regex(/^[0-9a-f]{64}$/),
    }),
  ),
});
export type ReferenceOnly = z.infer<typeof referenceOnly>;

const point = z.tuple([z.number(), z.number()]);
const inThree = z.strictObject({ ar: text, fr: text, en: text });
const positionConfidence = z.enum(["sure", "probable", "unknown"]);
const lookConfidence = z.enum(["photographed", "partly", "unknown"]);

/** `data/corrections.json`: what the collected maps have wrong or do not have. */
export const corrections = z.strictObject({
  about: text,
  /** How the official plan lies on the map. */
  plan: z.strictObject({
    file: text,
    coefficients: z.array(point).length(6),
    note: text,
  }),
  /** The ring road, as pieces of ways of the map. Each piece runs from the place nearest `from` to the one nearest `to`. */
  ring: z.strictObject({
    note: text,
    pieces: z.array(z.strictObject({ way: z.int(), from: point, to: point })).min(3),
  }),
  streets: z.strictObject({
    add: z.array(
      z.strictObject({
        line: z.array(point).min(2),
        kind: z.enum(["main", "road", "street", "alley", "track"]),
        width: z.number().positive().optional(),
        /** Laid with squared stone. */
        paved: z.boolean().optional(),
        reason: text,
        source: text,
        confidence: z.enum(["sure", "probable"]),
      }),
    ),
    remove: z.array(z.strictObject({ way: z.int(), reason: text, source: text })),
    /** Round islands in a junction. */
    islands: z.array(
      z.strictObject({ at: point, radius: z.number().positive(), reason: text, source: text }),
    ),
    /** Ways that end earlier: what comes behind the corner nearest `after` is left out, and `add` holds its true course. */
    cut: z.array(z.strictObject({ way: z.int(), after: point, reason: text, source: text })),
    /** Ways that are laid with squared stone. */
    paved: z.array(z.strictObject({ way: z.int(), reason: text, source: text })),
  }),
  /** Ground whose height a photograph shows, where the height model is too coarse. */
  terraces: z.array(
    z.strictObject({
      what: text,
      /**
       * Its edge: place, metres above the sea, and over how many metres the ground beside it comes back to the height model.
       * A supporting wall needs only a few.
       */
      edge: z.array(z.tuple([z.number(), z.number(), z.number(), z.number().positive()])).min(3),
      reason: text,
      source: text,
    }),
  ),
  /** Houses whose height a photograph shows. `at` lies anywhere inside, `top` is the edge of its parapet, in metres above the sea. */
  houses: z.array(
    z.strictObject({
      at: point,
      levels: z.int().min(1).max(5),
      top: z.number().optional(),
      reason: text,
      source: text,
    }),
  ),
});
export type Corrections = z.infer<typeof corrections>;

/** `data/given.json`: models that people gave, each in the place of a house of the ksar. */
const givenModel = z.strictObject({
  id: z.string().regex(/^[a-z0-9-]+$/),
  /** Where the origin of the model stands, inside the house. */
  at: point,
  /** Inside `data/given/`. */
  file: text,
  from: text,
  levels: z.int().min(1).max(5),
  /** Names of its small parts, which are only drawn from close by. */
  near: z.array(text),
  uncertain: text,
});
export type GivenModel = z.infer<typeof givenModel>;
export const givenModels = z.strictObject({ about: text, models: z.array(givenModel) });

/** `data/landmarks.json` */
export const landmarkDatabase = z.strictObject({
  about: text,
  confidence: z.record(z.string(), z.record(z.string(), text)),
  model: z.record(z.string(), text),
  sources: z.record(z.string(), text),
  /** Where a visitor can read a source themselves. */
  links: z.record(z.string(), z.url()),
  footprints: text,
  licence: text,
  photoRoot: text,
  landmarks: z.array(
    z.looseObject({
      id: z.string().regex(/^[a-z0-9-]+$/),
      name: z.strictObject({ ar: text, fr: text, en: text, other: z.array(text).optional() }),
      category: text,
      position: z.looseObject({
        lat: z.number().nullable(),
        lon: z.number().nullable(),
        footprint: text.nullable(),
        confidence: positionConfidence,
        basis: text,
        /** The ground it stands on. No ordinary house stands there. */
        site: z
          .strictObject({
            note: text,
            parts: z
              .array(
                z.union([
                  z.strictObject({
                    what: text,
                    /** Middle, length and width, and degrees of the length from east towards south. */
                    at: point,
                    size: point,
                    turn: z.number(),
                    source: text,
                  }),
                  z.strictObject({ what: text, osm: z.int() }),
                  z.strictObject({ what: text, ring: z.array(point).min(3), source: text }),
                  z.strictObject({ what: text, block: point }),
                  /** What stands along a street or over it. The street stays free. */
                  z.strictObject({ what: text, street: text }),
                ]),
              )
              .min(1),
          })
          .optional(),
      }),
      appearance: z.looseObject({
        confidence: lookConfidence,
        today: text.optional(),
        past: text.optional(),
      }),
      stateShown: text,
      model: text,
      /** The sources of its place and its look. Those of its history stand there. */
      sources: z.array(text),
      /** Where to look at it from, if no model says so. `far` is how far away the view from above begins, in metres. */
      view: z
        .strictObject({ from: point, to: point, far: z.number().positive().optional() })
        .optional(),
      /** The view from above, where the usual one shows too little: direction and how far down, in degrees, and metres. */
      above: z
        .strictObject({ turn: z.number(), tilt: z.number().positive(), far: z.number().positive() })
        .optional(),
      /** A board that stands for something that is gone or not found. `turn` is where it looks, from north towards east. */
      sign: z.strictObject({ at: point, turn: z.number(), says: inThree }).optional(),
      history: z.array(z.looseObject({ year: z.int().nullable(), text, source: text })),
      photos: z.array(text),
      uncertain: z.array(text),
    }),
  ),
  mosquesWithoutAName: z.array(z.unknown()),
  mosquesWithoutAPosition: z.array(z.unknown()),
});
export type LandmarkDatabase = z.infer<typeof landmarkDatabase>;

/** `data/texts/<language>.json`: everything a visitor reads. All languages have the same parts in the same order. */
export const textFile = z.strictObject({
  ui: z.record(z.string(), text),
  account: z.record(z.string(), text),
  contribute: z.record(z.string(), text),
  /** The pages for everybody: home, guide, questions, about, contact. */
  site: z.record(z.string(), text),
  categories: z.record(z.string(), text),
  views: z.record(z.string(), text),
  sources: z.record(z.string(), text),
  pictures: z.record(z.string(), text),
  /** What was made from the works of others, and how it was changed. */
  works: z.record(z.string(), z.strictObject({ name: text, changes: text })),
  landmarks: z.record(
    z.string(),
    z.strictObject({
      look: text,
      past: text.optional(),
      /** One for each entry of the database. */
      history: z.array(text),
      /** One for each entry of the database: the marks on the models point at them. */
      uncertain: z.array(text),
    }),
  ),
  about: z.array(z.strictObject({ title: text, text: z.array(text).min(1) })),
  guide: z.array(z.strictObject({ title: text, text: z.array(text).min(1) })),
  faq: z.array(z.strictObject({ title: text, text: z.array(text).min(1) })),
});
export type TextFile = z.infer<typeof textFile>;

const someWords = z.record(z.string(), text);
/** `data/texts/ber.json`: a language that is translated only in part. */
export const partOfTexts = z.strictObject({
  ui: someWords,
  site: someWords,
  contribute: someWords,
  account: someWords,
  categories: someWords,
});

/** `data/pictures.json`: photographs that are shown beside a landmark. */
export const pictureList = z.strictObject({
  about: text,
  pictures: z.array(
    z.strictObject({
      id: z.string().regex(/^[a-z0-9-]+$/),
      /** Inside `assets/download/`. */
      file: text,
      crop: z.tuple([z.int(), z.int(), z.int().positive(), z.int().positive()]),
      landmarks: z.array(text).min(1),
      author: text,
      source: z.url(),
      licence: text,
    }),
  ),
});

export type PictureList = z.infer<typeof pictureList>;

const place = z.tuple([z.number(), z.number(), z.number()]);

/** `public/assets/landmarks.json`: what the page knows about each landmark. The sentences are in the texts. */
export const landmarkFile = z.strictObject({
  /** Links to the sources that have one. */
  links: z.record(z.string(), z.url()),
  pictures: z.array(
    z.strictObject({
      id: text,
      /** Width and height in points. */
      size: z.tuple([z.int(), z.int()]),
      author: text,
      source: z.url(),
      licence: text,
    }),
  ),
  landmarks: z.array(
    z.strictObject({
      id: text,
      name: inThree,
      other: z.array(text),
      category: text,
      place: positionConfidence,
      look: lookConfidence,
      /** What stands there: a model, a sign, nothing of its own, or nothing because its place is not known. */
      shows: z.enum(["model", "sign", "land", "nothing"]),
      gone: z.boolean(),
      /** Where its name hangs, in metres. */
      at: place.optional(),
      /** Metres from the ground to its name. */
      high: z.number().positive().optional(),
      /** The ground it stands on, for finding it with the mouse, and how high it reaches. */
      ground: z.array(z.array(point)),
      top: z.number().optional(),
      /** The view from above: a point, a direction, how far down and how far away. Radians and metres. */
      above: z
        .strictObject({
          x: z.number(),
          z: z.number(),
          turn: z.number(),
          tilt: z.number(),
          far: z.number(),
        })
        .optional(),
      /** Where somebody stands before it: x, z, turn, tilt. */
      before: z.tuple([z.number(), z.number(), z.number(), z.number()]).optional(),
      sign: z.strictObject({ at: place, turn: z.number(), says: inThree }).optional(),
      /** Parts of the model that are not certain, and which sentence of `uncertain` says why. */
      marks: z.array(z.strictObject({ at: place, about: z.int().nonnegative() })),
      history: z.array(z.strictObject({ year: z.int().nullable(), sources: z.array(text).min(1) })),
      sources: z.array(text),
      pictures: z.array(text),
    }),
  ),
});
export type LandmarkFile = z.infer<typeof landmarkFile>;
export type Landmark = LandmarkFile["landmarks"][number];

/** `public/assets/credits.json`: whose works are part of the page. */
export const creditFile = z.array(
  z.strictObject({
    author: text,
    licence: text,
    /** Where the works are. */
    sources: z.array(z.url()).min(1),
    /** What was made from it: keys of `works` in the texts. */
    works: z.array(text).min(1),
  }),
);
export type CreditFile = z.infer<typeof creditFile>;

/** `public/assets/streets.json` */
export const streetFile = z.strictObject({
  /** The outline of the ksar along the ring road. */
  ring: z.array(point),
  /** Open land in the ksar, each place with its outlines and their holes. */
  open: z.array(
    z.strictObject({
      id: text,
      kind: z.enum(["cemetery", "square", "garden", "rock", "pitch", "yard"]),
      confidence: z.enum(["sure", "probable"]),
      shapes: z.array(z.array(z.array(point).min(3))),
    }),
  ),
  wadis: z.array(
    z.strictObject({ id: text, width: z.number().positive(), line: z.array(point).min(2) }),
  ),
  /** Traffic islands. */
  islands: z.array(z.strictObject({ at: point, radius: z.number().positive() })),
  streets: z.array(
    z.strictObject({
      id: text,
      kind: z.enum(["main", "road", "street", "alley", "track"]),
      width: z.number().positive(),
      line: z.array(point).min(2),
      measured: z.boolean(),
      paved: z.boolean().optional(),
      source: text,
      confidence: z.enum(["sure", "probable"]),
      name: text.optional(),
    }),
  ),
});
export type StreetFile = z.infer<typeof streetFile>;

const degrees = z.number();
const orbitView = z.strictObject({
  at: point,
  turn: degrees,
  tilt: degrees,
  far: z.number().positive(),
  /** Metres from the ground to the top of what it shows. A small screen then shows all of it below its bars. */
  high: z.number().positive().optional(),
});

/** `data/views.json`: the opening flight, and the views that show the town best. Metres and degrees. */
export const viewList = z.strictObject({
  about: text,
  opening: z.strictObject({
    stops: z
      .array(
        z.strictObject({
          /** Seconds since the beginning. */
          time: z.number().nonnegative(),
          at: point,
          /** Metres of the eye above the ground there. */
          high: z.number().positive(),
          to: point,
          /** Metres above the ground there. */
          toHigh: z.number(),
          shows: text,
        }),
      )
      .min(2),
    /** Where it ends, and after how many seconds. */
    end: orbitView.extend({ time: z.number().positive(), shows: text }),
    /** Until the light of the town is worked out, it does not go on after so many seconds. */
    wait: z.number().positive(),
    /** Names shown on the way. */
    names: z.array(z.strictObject({ landmark: text, from: z.number(), until: z.number() })),
  }),
  best: z.array(
    z.union([
      z.strictObject({ id: text, above: orbitView, shows: text }),
      z.strictObject({
        id: text,
        stand: z.strictObject({ at: point, turn: degrees, tilt: degrees }),
        shows: text,
      }),
    ]),
  ),
});
export type ViewList = z.infer<typeof viewList>;

const orbit = z.strictObject({
  x: z.number(),
  z: z.number(),
  turn: z.number(),
  tilt: z.number(),
  far: z.number().positive(),
});
const tallOrbit = orbit.extend({ high: z.number().positive().optional() });
/** `public/assets/views.json`: the same for the page, in metres above the sea and radians. */
export const viewFile = z.strictObject({
  opening: z.strictObject({
    stops: z.array(
      z.strictObject({
        time: z.number(),
        eye: z.tuple([z.number(), z.number(), z.number()]),
        turn: z.number(),
        tilt: z.number(),
      }),
    ),
    end: tallOrbit,
    wait: z.number(),
    names: z.array(z.strictObject({ landmark: text, from: z.number(), until: z.number() })),
  }),
  best: z.array(
    z.strictObject({
      id: text,
      above: tallOrbit.optional(),
      stand: z.tuple([z.number(), z.number(), z.number(), z.number()]).optional(),
    }),
  ),
});
export type Views = z.infer<typeof viewFile>;

/** `data/open-land.json`: where no ordinary house stands in the ksar, and the wadis. */
export const openLand = z.strictObject({
  about: text,
  open: z.array(
    z.strictObject({
      id: text,
      kind: z.enum(["cemetery", "square", "garden", "rock", "pitch", "yard"]),
      at: point,
      /** Length and width. Without them the whole block between the streets is meant. */
      size: point.optional(),
      /** Degrees of the length from east towards south. */
      turn: z.number().optional(),
      /** Levelled when it was made, like a square. */
      level: z.boolean().optional(),
      source: text,
      confidence: z.enum(["sure", "probable"]),
      note: text,
    }),
  ),
  wadis: z.array(
    z.strictObject({
      id: text,
      line: z.array(point).min(2),
      width: z.number().positive(),
      source: text,
      confidence: z.enum(["sure", "probable"]),
      note: text,
    }),
  ),
});
export type OpenLand = z.infer<typeof openLand>;

/** `data/plants.json`: what the satellite picture does not say about the plants. */
export const plantRules = z.strictObject({
  about: text,
  /** Dark places that are no grove: west, north, east and south edge. */
  notGreen: z.array(
    z.strictObject({ box: z.array(z.number()).length(4), source: text, reason: text }),
  ),
  /** Groves that the satellite picture does not show: too narrow for it, or grown since. */
  dense: z.array(
    z.strictObject({
      at: point,
      size: point,
      turn: z.number(),
      /** How green it is, as on the satellite picture: about 0.3 for single trees, and 0.75 for a dense grove. */
      green: z.number().min(0.2).max(1).optional(),
      /** Metres up to the hearts of the palms, where a photograph shows it. */
      tall: z.number().positive().optional(),
      source: text,
      note: text,
    }),
  ),
  /** Where the palms stand in rows. */
  rows: z.array(
    z.strictObject({
      at: point,
      size: point,
      turn: z.number(),
      /** Metres from one palm to the next. */
      step: z.number().min(4),
      source: text,
    }),
  ),
  single: z.array(
    z.strictObject({
      kind: z.enum(["palm", "tree", "bush"]),
      at: point,
      tall: z.number().positive(),
      source: text,
      note: text,
    }),
  ),
  lines: z.array(
    z.strictObject({
      kind: z.enum(["palm", "tree", "bush"]),
      line: z.array(point).min(2),
      step: z.number().positive(),
      tall: z.number().positive(),
      source: text,
      note: text,
    }),
  ),
});
export type PlantRules = z.infer<typeof plantRules>;

/** `data/quarters.json`: the houses outside the ksar, as far as the found outlines do not say it. */
export const quarterRules = z.strictObject({
  about: text,
  zones: z.strictObject({
    note: text,
    /** Metres from the middle of the ksar, and from a landmark. */
    aroundKsar: z.number().positive(),
    aroundLandmark: z.number().positive(),
    /** Houses within `within` metres of `at` get this zone, whatever the rule says. */
    changes: z.array(
      z.strictObject({
        at: point,
        within: z.number().positive(),
        zone: z.enum(["fronts", "simple"]),
        reason: text,
      }),
    ),
  }),
  /** Blocks between streets where houses stand everywhere: a place in each. */
  full: z.strictObject({ source: text, note: text, at: z.array(point) }),
  /** Outlines that are one large building. */
  whole: z.array(z.strictObject({ ms: z.int().nonnegative(), source: text, note: text })),
  /** Outlines where nothing is built. */
  open: z.array(z.strictObject({ ms: z.int().nonnegative(), source: text, note: text })),
  /** Places without buildings: west, north, east and south edge. */
  openBoxes: z.array(
    z.strictObject({ box: z.array(z.number()).length(4), source: text, note: text }),
  ),
});
export type QuarterRules = z.infer<typeof quarterRules>;

/** `data/outlines.json`: what became of each found outline. The numbers are places in the file of Microsoft. */
export const outlineList = z.strictObject({
  about: text,
  total: z.int().positive(),
  drawn: z.record(text, z.strictObject({ means: text, count: z.int().nonnegative() })),
  left: z.record(text, z.strictObject({ reason: text, outlines: z.array(z.int().nonnegative()) })),
});

const numbers = (count: number) => z.array(z.number()).length(count);

/** `data/photos.json`: photographs that serve as measuring tools. */
export const photoRecords = z.strictObject({
  about: text,
  /** How far the marks may lie from their places on average, in widths of the picture. */
  limit: z.number().positive(),
  photos: z.array(
    z.strictObject({
      id: z.string().regex(/^[a-z0-9-]+$/),
      /** Inside `assets/download/`. */
      file: text,
      size: numbers(2),
      shows: text,
      /** When the picture was taken. */
      state: text,
      use: z.enum(["measure", "look"]),
      why: text.optional(),
      /** Where the camera may have stood. */
      from: z
        .strictObject({ at: numbers(2), within: z.number().positive(), above: numbers(2) })
        .optional(),
      level: z.number().optional(),
      marks: z
        .array(
          z.strictObject({
            what: text,
            thing: text.optional(),
            at: numbers(2).optional(),
            above: z.number().optional(),
            hill: numbers(2).optional(),
            seen: z.array(z.number()).min(1).max(2),
            off: numbers(2).optional(),
            source: text,
          }),
        )
        .optional(),
      sizes: z
        .array(
          z.strictObject({ thing: text, what: text, at: numbers(2), rows: z.array(numbers(3)) }),
        )
        .optional(),
      /** The upper edge of the palms: from the left and from the top. */
      grove: z.array(numbers(2)).optional(),
      outline: z
        .strictObject({
          thing: text,
          corner: numbers(3),
          tips: z.number(),
          foot: z.number(),
          rows: z.array(numbers(3)),
        })
        .optional(),
    }),
  ),
});
export type PhotoRecords = z.infer<typeof photoRecords>;
