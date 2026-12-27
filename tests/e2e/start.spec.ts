import { expect, type Page } from "@playwright/test";
import sharp from "sharp";
import { complaints, test, uncovered } from "./support.ts";

/** How much the picture varies. A single colour would give 0. */
async function variety(page: Page): Promise<number> {
  const { channels } = await sharp(await page.screenshot()).stats();
  return Math.min(...channels.slice(0, 3).map(({ stdev }) => stdev));
}

/** Waits until nothing is loaded or worked out any more. */
const resting = (page: Page) =>
  expect(page.locator("html[data-quiet=yes]")).toBeAttached({ timeout: 30_000 });

/** How many points are drawn for each point of the page, in one direction. */
const points = (page: Page) =>
  page.evaluate(
    () => document.querySelector<HTMLCanvasElement>("canvas[data-engine]")!.width / innerWidth,
  );

const cover = (page: Page) => page.locator("#cover");

test("shows the 3D picture without an error", async ({ page }) => {
  const errors = complaints(page);
  await page.goto("/town/");
  await uncovered(page);
  await expect(page.locator("canvas[data-engine]")).toBeVisible();

  await resting(page);
  expect(await variety(page)).toBeGreaterThan(12);

  await page.waitForLoadState("networkidle");
  expect(errors).toEqual([]);
});

test("changes between the four lights without an error", async ({ page }) => {
  const errors = complaints(page);
  await page.goto("/town/");
  await uncovered(page);
  const seen = new Set<string>();
  for (const [name, preset] of [
    ["Midday", "midday"],
    ["Sunset", "sunset"],
    ["Blue hour", "blue"],
    ["Golden hour", "golden"],
  ] as const) {
    await page.getByRole("radio", { name }).check();
    await expect(page.locator(`html[data-light=${preset}]`)).toBeAttached();
    await resting(page);
    await page.waitForTimeout(150);
    const { channels } = await sharp(await page.screenshot()).stats();
    seen.add(channels.map(({ mean }) => Math.round(mean / 4)).join(" "));
  }
  expect(seen.size).toBe(4);
  expect(errors).toEqual([]);
});

test("draws every point again as soon as nothing moves", async ({ page }) => {
  // A computer that is much too slow.
  await page.addInitScript(() => {
    const real = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (draw) => real((time) => setTimeout(() => draw(time), 45));
  });
  await page.goto("/town/");
  await uncovered(page);
  await resting(page);
  await page.mouse.move(500, 300);
  await page.keyboard.down("ArrowLeft");
  await expect.poll(() => points(page), { timeout: 20_000 }).toBeLessThan(0.9);
  await page.keyboard.up("ArrowLeft");
  await expect.poll(() => points(page), { timeout: 10_000 }).toBeCloseTo(1, 2);
});

test.describe("on a dense screen", () => {
  test.use({ viewport: { width: 800, height: 500 }, deviceScaleFactor: 2 });

  test("draws all of its points only while nothing moves", async ({ page }) => {
    // Otherwise a fast computer would draw them all the time.
    await page.addInitScript(() => {
      const kept = JSON.parse(localStorage.getItem("berriane") ?? "{}") as object;
      localStorage.setItem("berriane", JSON.stringify({ ...kept, level: "base" }));
    });
    await page.goto("/town/");
    await uncovered(page);
    await resting(page);
    await expect.poll(() => points(page), { timeout: 10_000 }).toBeCloseTo(2, 2);
    // It stays like that, and does not change to and fro.
    for (let i = 0; i < 15; i++) {
      await page.waitForTimeout(70);
      expect(await points(page)).toBeCloseTo(2, 2);
    }
    await page.mouse.move(400, 300);
    await page.keyboard.down("ArrowLeft");
    await expect.poll(() => points(page)).toBeLessThan(1.3);
    await page.keyboard.up("ArrowLeft");
    await expect.poll(() => points(page), { timeout: 10_000 }).toBeCloseTo(2, 2);
  });
});

test("shows the name of the town while it loads", async ({ page }) => {
  let go = () => {};
  const held = new Promise<void>((done) => (go = done));
  await page.route("**/World-*.js", async (route) => {
    await held;
    await route.continue();
  });
  await page.goto("/town/", { waitUntil: "domcontentloaded" });
  await expect(cover(page)).toBeVisible();
  await expect(cover(page)).toContainText("آت إبرڨان");
  await expect(page.locator("canvas[data-engine]")).toHaveCount(0);
  go();
  await uncovered(page);
});

test("says so when the town cannot be loaded, and tries again", async ({ page }) => {
  await page.route("**/World-*.js", (route) => route.abort());
  await page.goto("/town/");
  await expect(page.getByRole("alert")).toContainText("could not be loaded");
  await uncovered(page);
  await page.unroute("**/World-*.js");
  await page.getByRole("button", { name: "Reload" }).click();
  await expect(page.locator("canvas[data-engine]")).toBeVisible();
  await uncovered(page);
});

test("says so when the browser has no WebGL 2, and loads nothing more", async ({ page }) => {
  await page.addInitScript(() => {
    // eslint-disable-next-line @typescript-eslint/unbound-method -- it is called with its own `this` below
    const real = HTMLCanvasElement.prototype.getContext as (...args: unknown[]) => unknown;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, ...args) {
      return args[0] === "webgl2" ? null : real.apply(this, args);
    } as typeof HTMLCanvasElement.prototype.getContext;
  });
  const fetched: string[] = [];
  page.on("request", (request) => fetched.push(request.url()));
  const errors = complaints(page);
  await page.goto("/town/");
  await expect(page.getByRole("alert")).toContainText("WebGL 2");
  await uncovered(page);
  await page.waitForLoadState("networkidle");
  expect(fetched.filter((url) => url.includes("World-"))).toEqual([]);
  expect(errors).toEqual([]);
});
