// Measures in a real browser what the town costs, and compares it with the limits of the blueprint:
//   npm run build && npm run measure
// `npm run measure route` or `npm run measure flight` does only one of its two parts. `npm run measure high` goes the
// same route on the quality level "high". Its times only count on a computer with a graphics card of its own.
// `npm run measure given` goes the route through a town in which every third house has a heavy published model.
//
// The limit of the screen is off. With it, the graphics card would save power and work slowly. Nothing else should
// run beside it. The report is written to `test-results/measure.json`. The numbers belong to the computer they come
// from.

import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { cpus } from "node:os";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import type { Page } from "@playwright/test";
import { cardOf, launch, serve } from "./lib/browser.ts";
import { roughWall } from "../tests/support/glb.ts";
import { packGiven } from "../ui/src/core/given.ts";
import {
  FORMS,
  MOST_TRIANGLES,
  type FormOf,
  type PublishedModel,
} from "../ui/src/data/published.ts";
import { readShape } from "../ui/src/data/shape.ts";
import { simpler } from "../ui/src/data/simpler.ts";
import { spotOfHouse } from "../ui/src/data/spot.ts";
import { ground, houses, outside } from "./lib/town.ts";
import { listen, stir, type Picture } from "./lib/listen.ts";

const root = join(import.meta.dirname, "..");
/** With `npm run measure given` every third house has a published model of the heaviest kind. */
const crowd = process.argv[2] === "given" ? crowded() : undefined;
function crowded() {
  const whole = readShape(roughWall(70));
  const shapes = {
    fine: whole,
    middle: simpler(whole, MOST_TRIANGLES.middle),
    far: simpler(whole, MOST_TRIANGLES.far),
  };
  const all = [...houses, ...outside].filter((_, i) => i % 3 === 0);
  const triangles = Object.fromEntries(
    FORMS.map((form) => [form, shapes[form].index.length / 3]),
  ) as PublishedModel["triangles"];
  const models = all.map((house, i): PublishedModel => {
    const { at } = spotOfHouse(house, ground);
    return { id: String(i), at, buildings: [at], credit: "", triangles, high: 6 };
  });
  const form = (id: string, form: FormOf) =>
    gzipSync(packGiven([{ id, at: models[Number(id)]!.at, ...shapes[form] }]));
  return { models, form };
}

const PORT = 4311;
const PICTURES = 90;
/** Seconds of the opening flight that are looked at together. */
const PART = 9;

/** The fixed way through the town. Every stop has to keep the limits. */
const ROUTE = {
  overview: "#orbit=20,20,28,24,780",
  "from the east": "#orbit=120,-40,260,9,520",
  "low over the ksar": "#orbit=60,-120,20,20,140",
  "from high above": "#orbit=0,300,350,55,2600",
  "in the market street": "#fly=-29,-8,0,0",
  "over the square": "#fly=-72,-77,97,0",
  "the main road": "#fly=-227,383,133,0",
  // Nowhere else do so many houses with fronts stand around a visitor.
  "the densest new quarter": "#fly=-383,485,150,0",
};
/** At these stops the visitor is seen from behind, with their body and its shadow. */
const BEHIND = { "behind the visitor, main road": "#fly=-227,383,133,1" };

/** At these stops a panel is open as well. The map and the names are there at every stop. */
const READING = {
  "reading, over the ksar": "#orbit=60,-120,20,20,141",
  "reading, in the souk": "#fly=-72,-77,97,1",
};

/** Quality level "base" of the blueprint, for integrated graphics. */
const BASE = {
  // 60 pictures in a second are the aim, and 30 the least.
  "usual picture (ms)": 1000 / 60,
  "slow picture, 1 in 20 (ms)": 1000 / 30,
  "draw calls": 150,
  triangles: 800_000,
  "download until the first picture (MB)": 15,
};
/** Quality level "high", for graphics cards of their own. */
const HIGH: typeof BASE = {
  ...BASE,
  "slow picture, 1 in 20 (ms)": 1000 / 60,
  "draw calls": 300,
  triangles: 3_000_000,
};
/** The page may draw fewer points while something moves, but not so few that it shows. */
const LEAST_SHARP = 0.8;

const only = process.argv[2];
if (only !== undefined && !["route", "flight", "high", "given"].includes(only))
  throw new Error(`There is no part "${only}", only "route", "flight", "high" and "given"`);
const level = only === "high" ? "high" : "base";
const LIMITS = level === "high" ? HIGH : BASE;

if (!existsSync(join(root, "dist/index.html"))) {
  console.error("There is no build yet. Run: npm run build");
  process.exit(1);
}

const server = await serve(PORT);
const browser = await launch("--disable-frame-rate-limit", "--disable-gpu-vsync");
const round = (value: number) => Number(value.toFixed(2));
const broken: string[] = [];

/** Opens the page as somebody who saw the opening flight before, or not. */
async function open(flown: boolean): Promise<Page> {
  const context = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  if (crowd) {
    await context.route("**/api/models", (route) =>
      route.fulfill({ json: { models: crowd.models } }),
    );
    await context.route("**/api/models/*/*", (route) => {
      const [id, form] = new URL(route.request().url()).pathname.split("/").slice(-2);
      return route.fulfill({ body: crowd.form(id!, form as FormOf) });
    });
  }
  const page = await context.newPage();
  page.on("pageerror", (error) => broken.push(error.message));
  await page.addInitScript(listen);
  await page.addInitScript((kept) => localStorage.setItem("berriane", JSON.stringify(kept)), {
    level,
    preset: "golden",
    flown,
  });
  await page.goto(`${server.url}town/`);
  await page.locator("#cover").waitFor({ state: "hidden", timeout: 60_000 });
  return page;
}

/** The page draws fewer points when the computer is too slow. Without this number that would look like speed. */
const sharpnessOf = (page: Page) =>
  page.evaluate(
    () => document.querySelector<HTMLCanvasElement>("canvas[data-engine]")!.width / innerWidth,
  );

interface Stop {
  place: string;
  usual: number;
  slow: number;
  work: number;
  calls: number;
  triangles: number;
  sharpness: number;
}
function summed(place: string, pictures: readonly Picture[], sharpness: number): Stop {
  const sorted = (what: "time" | "work") => pictures.map((one) => one[what]).sort((a, b) => a - b);
  const at = (share: number) => sorted("time")[Math.floor((pictures.length - 1) * share)]!;
  return {
    place,
    usual: round(at(0.5)),
    slow: round(at(0.95)),
    work: round(sorted("work")[pictures.length >> 1]!),
    calls: Math.max(...pictures.map(({ calls }) => calls)),
    triangles: Math.round(Math.max(...pictures.map(({ triangles }) => triangles))),
    sharpness: round(sharpness),
  };
}

/** Stands still at every stop of the way through the town. */
async function route(): Promise<{ stops: Stop[]; firstMB: number }> {
  const before = server.sent();
  const page = await open(true);
  const firstMB = server.sent() - before;
  await page.evaluate(stir);
  const stops: Stop[] = [];
  for (const [name, hash] of Object.entries({ ...ROUTE, ...BEHIND, ...READING })) {
    await page.evaluate((to) => (location.hash = to), hash);
    if (name in BEHIND) {
      // An address opens through the own eyes. The figure is loaded when it is seen for the first time.
      await page.waitForTimeout(400);
      await page.keyboard.press("v");
      await page.waitForLoadState("networkidle");
      await page.waitForTimeout(600);
    }
    if (name in READING && !(await page.locator(".panel").count())) await page.keyboard.press("/");
    // Time for the page to find its pace here.
    await page.waitForTimeout(1500);
    // A slow computer works out the light for half a minute.
    await page.waitForFunction(() => document.documentElement.dataset.quiet !== "no", undefined, {
      timeout: 120_000,
    });
    const pictures = await page.evaluate(async (amount) => {
      const { pictures } = window as unknown as { pictures: Picture[] };
      // What was drawn while something was still loading does not count.
      pictures.length = 0;
      const end = performance.now() + 9_000;
      while (pictures.length < amount && performance.now() < end)
        await new Promise((done) => setTimeout(done, 100));
      return [...pictures];
    }, PICTURES);
    if (pictures.length < PICTURES / 2)
      throw new Error(`${name}: only ${pictures.length} pictures were drawn. ${broken.join(" ")}`);
    stops.push(summed(name, pictures, await sharpnessOf(page)));
  }
  await page.context().close();
  return { stops, firstMB };
}

/** Watches the opening flight from the first picture to the last, as on the first visit, while the light is still worked out. */
async function flight(): Promise<Stop[]> {
  const page = await open(false);
  const parts = await page.evaluate(async (seconds) => {
    const { pictures } = window as unknown as { pictures: Picture[] };
    const canvas = document.querySelector<HTMLCanvasElement>("canvas[data-engine]")!;
    const parts: { pictures: Picture[]; sharpness: number }[] = [];
    pictures.length = 0;
    while (document.querySelector(".opening")) {
      const end = performance.now() + seconds * 1000;
      let sharpness = 9;
      while (performance.now() < end && document.querySelector(".opening")) {
        await new Promise((done) => setTimeout(done, 100));
        sharpness = Math.min(sharpness, canvas.width / innerWidth);
      }
      parts.push({ pictures: pictures.splice(0), sharpness });
    }
    return parts;
  }, PART);
  if (parts.length < 4) throw new Error("The opening flight ended too early");
  await page.context().close();
  const all = parts.flatMap(({ pictures }) => pictures);
  console.log(
    `Opening flight: ${all.length} pictures, the longest one took ${round(Math.max(...all.map(({ time }) => time)))} ms`,
  );
  return parts.map(({ pictures, sharpness }, i) =>
    summed(`opening flight, from second ${i * PART}`, pictures, sharpness),
  );
}

try {
  // Whether this browser can reach the graphics card at all.
  const probe = await browser.newPage();
  const card = await cardOf(probe);
  await probe.close();
  if (/swiftshader|llvmpipe|basic render/i.test(card))
    throw new Error(`Drawn on the processor (${card}), so the times would say nothing`);

  const stops: Stop[] = [];
  let firstMB: number | undefined;
  if (only !== "flight") {
    const found = await route();
    stops.push(...found.stops);
    firstMB = found.firstMB;
  }
  if (only === undefined || only === "flight") stops.push(...(await flight()));
  if (broken.length > 0) throw new Error(`The page has errors:\n${broken.join("\n")}`);

  const most = (what: "usual" | "slow" | "calls" | "triangles") =>
    Math.max(...stops.map((stop) => stop[what]));
  const all: Partial<Record<keyof typeof LIMITS, number>> = {
    "usual picture (ms)": most("usual"),
    "slow picture, 1 in 20 (ms)": most("slow"),
    "draw calls": most("calls"),
    triangles: most("triangles"),
    ...(firstMB !== undefined && { "download until the first picture (MB)": firstMB }),
  };
  const lines = Object.entries(all).map(([what, value]) => {
    const limit = LIMITS[what as keyof typeof LIMITS];
    // One decimal: a screen that is said to show 60 pictures a second shows 59.94, and the page follows that.
    return { what, value: round(value), limit: round(limit), ok: value <= limit + 0.05 };
  });
  const sharp = Math.min(...stops.map(({ sharpness }) => sharpness));
  lines.push({
    what: "sharpness while moving",
    value: sharp,
    limit: LEAST_SHARP,
    ok: sharp >= LEAST_SHARP,
  });
  const computer = cpus()[0]!.model.trim();
  console.log(`1920 x 1080, level "${level}", on ${computer}, ${card}`);
  console.table(stops);
  console.table(lines);
  mkdirSync(join(root, "test-results"), { recursive: true });
  writeFileSync(
    join(root, `test-results/measure${only ? `-${only}` : ""}.json`),
    `${JSON.stringify({ computer, card, stops, lines }, null, 2)}\n`,
  );
  if (lines.some(({ ok }) => !ok)) process.exitCode = 1;
} finally {
  await browser.close();
  await server.close();
}
