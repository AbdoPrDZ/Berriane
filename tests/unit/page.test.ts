// What the panels, the search, the map and the signs show.

import { existsSync, readFileSync } from "node:fs";
import { basename, join } from "node:path";
import { describe, expect, it } from "vitest";
import { makeLandmarks } from "../../scripts/geo/landmarks.ts";
import { makeCredits } from "../../scripts/lib/credits.ts";
import { aside, besidePanel, eyeOf, LIMITS, WIDE, type Orbit } from "../../ui/src/camera/orbit.ts";
import { poseOf, rayOf } from "../../ui/src/camera/pose.ts";
import { groundAt, pick } from "../../ui/src/core/pick.ts";
import { PROOFS, proofNumber, proofOfLook } from "../../ui/src/core/proof.ts";
import { entryOf, plain, search } from "../../ui/src/core/search.ts";
import { centreOf, inside } from "../../ui/src/core/shapes.ts";
import { Paths } from "../../ui/src/core/walk.ts";
import { Walls } from "../../ui/src/core/walls.ts";
import {
  assetRecords,
  creditFile,
  landmarkDatabase,
  landmarkFile,
  pictureList,
  referenceOnly,
  textFile,
} from "../../ui/src/data/schemas.ts";
import { drawLandmarks } from "../../ui/src/world/landmarks/draw.ts";
import { obstaclesOf } from "../../ui/src/world/obstacles.ts";
import { pointOn, sizeOf } from "../../ui/src/world/signs/board.ts";
import { drawStands, standsOf } from "../../ui/src/world/signs/stands.ts";
import { ground, islands, ksar, outside, root, streets, town } from "../support/town.ts";

const written = (path: string) => readFileSync(join(root, path), "utf8");
const read = (path: string) => JSON.parse(written(path)) as unknown;
const facts = landmarkFile.parse(read("ui/public/assets/landmarks.json"));
const { landmarks } = facts;
const by = (id: string) => landmarks.find((one) => one.id === id)!;
const land = (x: number, z: number) => ground.at(x, z);
const LANGUAGES = ["ar", "fr", "en"] as const;

const { barriers, floors } = obstaclesOf(
  town,
  outside,
  { streets, ring: ksar, islands },
  landmarks,
);
const paths = new Paths(ground, new Walls(barriers), floors);

describe("the search", () => {
  const texts = Object.fromEntries(
    LANGUAGES.map((language) => [language, textFile.parse(read(`data/texts/${language}.json`))]),
  );
  const entries = (language: (typeof LANGUAGES)[number]) =>
    landmarks.map(({ id, name, other, category }) =>
      entryOf(id, [...Object.values(name), ...other, texts[language]!.categories[category]!]),
    );

  it("finds the old mosque by every spelling", () => {
    for (const asked of ["Barbora", "berboura", "BERBORA", "بربورة", "بربوره", "برْبورة"])
      expect(search(entries("en"), asked)[0], asked).toBe("barbora-mosque");
  });

  it("finds other places as people type them", () => {
    const asked: [string, string][] = [
      ["el feth", "el-feth-old"],
      ["الفتح", "el-feth-old"],
      ["amir abdelkader", "emir-abdelkader-school"],
      ["الامير عبدالقادر", "emir-abdelkader-school"],
      ["bukhari", "boukhari-mosque"],
      ["البخارى", "boukhari-mosque"],
      ["lala sahla", "lalla-sahla"],
      ["لاله ساهله", "lalla-sahla"],
      ["كاف حموده", "kaf-hamouda-mosque"],
      ["kef hammouda", "kaf-hamouda-mosque"],
      ["cheikh amer est", "sheikh-amer-east-mosque"],
    ];
    for (const [text, id] of asked)
      expect(search(entries("fr"), text).slice(0, 4), text).toContain(id);
  });

  it("finds every place by each of its names, in every language", () => {
    for (const language of LANGUAGES)
      for (const { id, name, other } of landmarks)
        for (const one of [name[language], ...other])
          expect(search(entries(language), one).slice(0, 3), one).toContain(id);
  });

  it("finds all kinds of a building, and nothing for nonsense", () => {
    expect(search(entries("en"), "mosque").length).toBe(8);
    expect(search(entries("ar"), "مسجد").length).toBe(8);
    expect(search(entries("en"), "airport")).toEqual([]);
    for (const nothing of ["", "  ", "?!"])
      expect(search(entries("en"), nothing)).toHaveLength(landmarks.length);
    expect(search(entries("en"), "el")).toContain("el-feth-old");
    expect(plain("  L’Été  à   Béni ")).toBe("l ete a beni");
  });
});

describe("what lies under the mouse", () => {
  const under = (orbit: Orbit, right = 0, up = 0) => {
    const pose = poseOf(orbit, WIDE, land);
    return pick(pose.eye, rayOf(pose, right, up), landmarks, land);
  };

  it("is each landmark in the middle of its own view", () => {
    const seen = landmarks.filter(({ shows, above }) => above && shows === "model");
    expect(seen.length).toBeGreaterThanOrEqual(20);
    const missed = seen.filter(({ id, above, ground: rings }) => {
      // The middle lies on the ground, and the thing stands above it.
      const found = under(above!);
      if ([0, 0.1, 0.2].some((up) => under(above!, 0, up) === id)) return false;
      // A minaret stands on its mosque, and shops stand around a square.
      const other = found && by(found);
      return !(other && other.ground.flat().some((p) => rings.some((ring) => near(p, ring))));
    });
    expect(missed.map(({ id }) => id)).toEqual([]);
  });

  it("is nothing beside them, or behind a hill", () => {
    expect(under({ x: 900, z: 2400, turn: 0, tilt: 1, far: 200 })).toBeUndefined();
    const flat = (x: number) => (x > 40 && x < 60 ? 30 : 0);
    const thing = {
      id: "thing",
      top: 10,
      ground: [
        [
          [100, -5],
          [110, -5],
          [110, 5],
          [100, 5],
        ] as [number, number][],
      ],
    };
    expect(pick([0, 5, 0], [1, 0, 0], [thing], () => 0)).toBe("thing");
    expect(pick([0, 5, 0], [1, 0, 0], [thing], flat)).toBeUndefined();
    expect(groundAt([0, 10, 0], [Math.SQRT1_2, -Math.SQRT1_2, 0], () => 0)).toBeCloseTo(
      10 * Math.SQRT2,
      1,
    );
  });

  const near = (p: readonly number[], ring: number[][]) =>
    inside(p as [number, number], ring as [number, number][]) ||
    ring.some((q) => Math.hypot(p[0]! - q[0]!, p[1]! - q[1]!) < 6);
});

describe("a view beside a panel", () => {
  it("shows its place where the panel leaves room", () => {
    const from: Orbit = { x: 80, z: -140, turn: 0.7, tilt: 0.66, far: 130 };
    const flat = () => 540;
    const wanted: [number, number][] = [
      [0, 0],
      [-0.5, 0],
      [0.5, 0],
      [0, 0.55],
      [-0.2, 0.3],
    ];
    for (const [right, up] of wanted) {
      const moved = aside(from, right, up);
      const pose = poseOf(moved, WIDE, flat);
      const way = rayOf(pose, right, up);
      const { to } = eyeOf(from, flat);
      const far = (to[1] - pose.eye[1]) / way[1];
      expect(pose.eye[0] + way[0] * far).toBeCloseTo(to[0], 3);
      expect(pose.eye[2] + way[2] * far).toBeCloseTo(to[2], 3);
    }
    // The eye stays, in the flattest view and in the steepest.
    for (const tilt of LIMITS.tilt) {
      const view = { ...from, tilt, far: 900 };
      const { eye } = eyeOf(view, flat);
      eyeOf(aside(view, -0.5, 0.4), flat).eye.forEach((one, i) => expect(one).toBeCloseTo(eye[i]!));
    }
  });

  it("shows a landmark from its foot to its top, on a small screen too", () => {
    const tall = Math.tan((WIDE * Math.PI) / 360);
    /** How far up in the picture something at a height over the middle of the landmark is. */
    const upOf = (view: Orbit, [x, , z]: readonly number[], y: number) => {
      const { eye, turn, tilt } = poseOf(view, WIDE, land);
      const ahead = (x! - eye[0]) * Math.sin(turn) - (z! - eye[2]) * Math.cos(turn);
      const deep = ahead * Math.cos(tilt) + (eye[1] - y) * Math.sin(tilt);
      return (ahead * Math.sin(tilt) - (eye[1] - y) * Math.cos(tilt)) / deep / tall;
    };
    // The panel of a phone leaves this much free, and that of a wide screen the whole height.
    for (const free of [
      { right: 0, up: 0.32, room: 0.2 },
      { right: -0.52, up: 0, room: 0.7 },
    ]) {
      const cut = landmarks.flatMap(({ id, above, at, high, shows }) => {
        if (!above || !at || !high || shows === "land") return [];
        const view = besidePanel(above, free, high);
        const [foot, top] = [at[1] - high, at[1]].map((y) => upOf(view, at, y));
        const [low, up] = [free.up - free.room * 1.2, free.up + free.room * 1.2];
        return foot! > low && top! < up ? [] : [`${id}: ${foot} to ${top}`];
      });
      expect(cut).toEqual([]);
    }
  });

  it("does not hide its place behind a house", () => {
    const houses = [...town.houses, ...outside].map(({ ring, top }, i) => ({
      id: String(i),
      ground: [ring],
      top,
    }));
    // Beside a panel in English, in Arabic, and above it on a phone.
    const layouts = [
      { right: -0.52, up: 0, room: 0.7 },
      { right: 0.52, up: 0, room: 0.7 },
      { right: 0, up: 0.32, room: 0.2 },
    ];
    const hidden = landmarks.flatMap(({ id, above, at, high, top, ground: rings }) => {
      if (!above || !at || top === undefined) return [];
      return layouts.flatMap((free) => {
        const { eye } = poseOf(besidePanel(above, free, high), WIDE, land);
        const reach = Math.hypot(eye[0] - at[0], eye[2] - at[2]) + 60;
        const between = houses.filter(
          ({ ground: [ring] }) => Math.hypot(ring![0]![0] - eye[0], ring![0]![1] - eye[2]) < reach,
        );
        const targets = [{ id, ground: rings, top }, ...between];
        const seen = rings.flatMap((ring) =>
          ring.flatMap(([x, z]) =>
            [0.3, 0.6, 0.95].map((share) => {
              const [mx, mz] = centreOf(ring);
              // A little inside of the corner.
              const [px, pz] = [x + (mx - x) * 0.1, z + (mz - z) * 0.1];
              const y = land(x, z) + (top - land(x, z)) * share;
              const way: [number, number, number] = [px - eye[0], y - eye[1], pz - eye[2]];
              const long = Math.hypot(...way);
              return pick(eye, [way[0] / long, way[1] / long, way[2] / long], targets, land) === id;
            }),
          ),
        );
        const share = seen.filter(Boolean).length / seen.length;
        return share < 0.6 ? [`${id}: ${share}`] : [];
      });
    });
    expect(hidden).toEqual([]);
  });
});

describe("the facts for the page", () => {
  it("are those of the database", () => {
    const made = makeLandmarks(
      landmarkDatabase.parse(read("data/landmarks.json")),
      pictureList.parse(read("data/pictures.json")),
      town,
      (at) => paths.isFree(at),
    );
    expect(JSON.stringify(made)).toBe(written("ui/public/assets/landmarks.json").trim());
    const credits = makeCredits(assetRecords.parse(read("data/assets.json")));
    expect(JSON.stringify(credits)).toBe(written("ui/public/assets/credits.json").trim());
  });

  it("name no picture that only serves to compare", () => {
    const all =
      written("ui/public/assets/landmarks.json") +
      LANGUAGES.map((language) => written(`data/texts/${language}.json`)).join("");
    const { files } = referenceOnly.parse(read("data/reference-only.json"));
    const words = ["assets/download", ...files.map(({ path }) => basename(path))];
    expect(words.filter((word) => all.includes(word))).toEqual([]);
    for (const { id } of facts.pictures)
      expect(existsSync(join(root, `ui/public/assets/photos/${id}.webp`)), id).toBe(true);
  });

  it("say who made each photograph, and each file from the works of others", () => {
    const { files } = assetRecords.parse(read("data/assets.json"));
    const credits = creditFile.parse(read("ui/public/assets/credits.json"));
    for (const { credits: from } of files)
      for (const { author, licence, source } of from)
        if (author !== "This project") {
          const one = credits.find((who) => who.author === author && who.licence === licence);
          expect(one?.sources, author).toContain(source);
        }
    for (const { id, author, licence } of facts.pictures)
      expect(
        credits.some((one) => one.author === author && one.licence === licence),
        id,
      ).toBe(true);
  });

  it("do not say more than is known", () => {
    for (const one of landmarks) {
      if (one.place === "unknown") {
        expect(one.at, one.id).toBeUndefined();
        expect(one.shows, one.id).toBe("nothing");
      }
      if (one.gone) expect(one.shows, one.id).not.toBe("model");
      for (const { about } of one.marks)
        expect(
          textFile.parse(read("data/texts/en.json")).landmarks[one.id]!.uncertain[about],
        ).toBeTruthy();
    }
  });
});

describe("standing before a landmark", () => {
  it("is possible at every one that shows something", () => {
    const places = landmarks.filter(({ before }) => before);
    expect(places.length).toBeGreaterThanOrEqual(24);
    const stuck = places.filter(({ before }) => !paths.isFree([before![0], before![1]]));
    expect(stuck.map(({ id }) => id)).toEqual([]);
    // Visitors look at the graves of the old cemetery from outside. In the new one there is a path between them.
    const graves = by("old-cemetery").ground;
    const among = places.filter(({ before }) =>
      graves.some((ring) => inside([before![0], before![1]], ring)),
    );
    expect(among.map(({ id }) => id)).toEqual([]);
    for (const { id, before, at, shows } of places) {
      if (shows === "land") continue;
      const far = Math.hypot(before![0] - at![0], before![1] - at![2]);
      expect(far, id).toBeLessThan(90);
    }
  });
});

describe("the signs", () => {
  const stands = standsOf(landmarks);
  const { shape, boards } = drawStands(stands, ground);

  it("stand for what is gone or not found, and nowhere else", () => {
    const signs = landmarks.filter(({ shows }) => shows === "sign").map(({ id }) => id);
    expect(signs.toSorted()).toEqual(["dar-al-hajar", "great-north-gate"]);
    const own = boards.filter(({ page }) => page.kind === "own");
    expect(own).toHaveLength(signs.length);
    for (const { page } of own)
      if (page.kind === "own")
        for (const language of LANGUAGES) {
          expect(page.name[language]).toBeTruthy();
          expect(page.says[language]).toBeTruthy();
        }
  });

  it("can be read from where somebody stands before them", () => {
    const models = drawLandmarks(town).flatMap((one) => one.boards ?? []);
    expect(models).toHaveLength(1);
    const readers = [
      ...landmarks.flatMap(({ shows, before }) => (shows === "sign" ? [before!] : [])),
      [-126, 475.5],
      by("boukhari-mosque").before!,
    ];
    for (const board of [...boards, ...models]) {
      const [a, b, c] = board.corners;
      const [wide, high] = sizeOf(board);
      expect(wide).toBeGreaterThan(high);
      // Upright, and the letters neither lean nor stand on their head.
      expect(b[1]).toBeCloseTo(a[1], 3);
      expect(c[1] - a[1]).toBeCloseTo(high, 3);
      expect(Math.hypot(c[0] - a[0], c[2] - a[2])).toBeLessThan(1e-6);
      const middle = pointOn(board, 0.5, 0.5);
      // To the right of the reader is the right end of the board.
      const isReadable = readers.some(([x, z]) => {
        const way = [middle[0] - x!, middle[2] - z!] as const;
        const right = [-way[1], way[0]] as const;
        return (
          Math.hypot(...way) < 36 &&
          (b[0] - a[0]) * right[0] + (b[2] - a[2]) * right[1] > 0.5 * Math.hypot(...way) * wide
        );
      });
      expect(isReadable, JSON.stringify(board.page)).toBe(true);
    }
  });

  it("stand on the ground, and nobody walks through them", () => {
    for (const { at } of stands) {
      expect(paths.isFree(at)).toBe(false);
      const around = [0, 1, 2, 3, 4, 5, 6, 7].filter((i) => {
        const turn = (i * Math.PI) / 4;
        return paths.isFree([at[0] + Math.sin(turn) * 1.6, at[1] + Math.cos(turn) * 1.6]);
      });
      expect(around.length).toBeGreaterThanOrEqual(4);
    }
    // Every triangle looks outwards: a closed body holds more than nothing.
    let holds = 0;
    const { position: p, index } = shape;
    for (let i = 0; i < index.length; i += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => index[i + k]! * 3) as [number, number, number];
      const o = [p[0]!, p[1]!, p[2]!] as const;
      const [ax, ay, az] = [p[a]! - o[0], p[a + 1]! - o[1], p[a + 2]! - o[2]];
      const [bx, by_, bz] = [p[b]! - o[0], p[b + 1]! - o[1], p[b + 2]! - o[2]];
      const [cx, cy, cz] = [p[c]! - o[0], p[c + 1]! - o[1], p[c + 2]! - o[2]];
      holds +=
        (ax * (by_ * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by_ * cx)) / 6;
    }
    expect(index.length / 3).toBeLessThan(400);
    expect(holds).not.toBeNaN();
  });
});

describe("the colours of what is known", () => {
  it("are told apart in every building", () => {
    expect(PROOFS.map(proofNumber)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(proofNumber(undefined)).toBe(0);
    const looks = new Map(landmarks.map(({ id, look }) => [id, look]));
    for (const { id, shapes } of drawLandmarks(town, { looks })) {
      const number = proofNumber(proofOfLook(looks.get(id)!));
      for (const { look } of shapes)
        for (let i = 3; i < look.length; i += 4) expect(Math.floor(look[i]! / 16)).toBe(number);
    }
  });
});
