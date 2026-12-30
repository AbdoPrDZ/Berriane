import { expect, type Page } from "@playwright/test";
import { test, uncovered } from "./support.ts";

/** Where the visitor stands and what they do, which the page tells for tests. */
const visitor = (page: Page) =>
  page.evaluate(() => {
    const { at = "", motion = "", view = "" } = document.documentElement.dataset;
    const [x = 0, y = 0, z = 0] = at.split(" ").map(Number);
    return { x, y, z, motion, view: Number(view) };
  });
const doing = (page: Page, motion: string) =>
  expect.poll(async () => (await visitor(page)).motion, { timeout: 5000 }).toBe(motion);

/** Walks in the square of the souk, seen from behind. */
async function begin(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/town/#fly=-72,-77,97,0");
  await uncovered(page);
  await expect(page.locator("html[data-mode=fly]")).toBeAttached({ timeout: 20_000 });
  // On a touch screen the buttons are hidden while somebody walks.
  const show = page.getByRole("button", { name: "Show the buttons" });
  const isHidden = await show.isVisible();
  if (isHidden) await show.click();
  await page.getByRole("button", { name: "Drone camera" }).click();
  if (isHidden) await page.getByRole("button", { name: "Hide the buttons" }).click();
  await doing(page, "hover");
  return errors;
}

test("the space bar lifts the drone after a click on a button", async ({ page }) => {
  await begin(page);
  const eyes = page.getByRole("button", { name: "Drone camera" });
  for (const one of [eyes, eyes, page.getByRole("radio", { name: "Sunset" })]) {
    await one.click();
    const { y } = await visitor(page);
    await page.keyboard.down("Space");
    await expect.poll(async () => (await visitor(page)).y).toBeGreaterThan(y + 0.3);
    await page.keyboard.up("Space");
  }
});

test("flies, rises and gets faster with the keyboard", async ({ page }) => {
  const errors = await begin(page);
  const start = await visitor(page);
  await page.keyboard.down("KeyW");
  await doing(page, "fly");
  await page.keyboard.down("ShiftLeft");
  await doing(page, "fast");
  await page.keyboard.down("Space");
  await expect.poll(async () => (await visitor(page)).y).toBeGreaterThan(start.y + 0.3);
  for (const key of ["Space", "ShiftLeft", "KeyW"]) await page.keyboard.up(key);
  await doing(page, "hover");
  const { y } = await visitor(page);
  await page.keyboard.down("KeyC");
  await expect.poll(async () => (await visitor(page)).y).toBeLessThan(y - 0.3);
  await page.keyboard.up("KeyC");
  // The view looks to the east.
  expect((await visitor(page)).x).toBeGreaterThan(start.x + 3);
  expect(errors).toEqual([]);
});

test("has every shader ready before a fast run through the town", async ({ page }) => {
  // The light of the whole town takes long while other tests share the computer.
  test.setTimeout(90_000);
  await page.addInitScript(() => {
    const all = window as unknown as { made: number };
    all.made = 0;
    // eslint-disable-next-line @typescript-eslint/unbound-method
    const link = WebGL2RenderingContext.prototype.linkProgram;
    WebGL2RenderingContext.prototype.linkProgram = function (program) {
      all.made++;
      link.call(this, program);
    };
  });
  const errors = await begin(page);
  await expect(page.locator("html[data-quiet=yes]")).toBeAttached({ timeout: 40_000 });
  const made = () => page.evaluate(() => (window as unknown as { made: number }).made);
  const before = await made();
  expect(before).toBeGreaterThan(10);
  // Along the main road, past trees, rocks and houses that were not there before.
  await page.goto("/town/#fly=-227,383,133,0");
  await page.keyboard.down("KeyW");
  for (let step = 0; step < 2; step++) await page.keyboard.press("ShiftLeft", { delay: 40 });
  await page.waitForTimeout(3000);
  await page.keyboard.up("KeyW");
  // Trees with broad leaves, palms, a yard, and a board with writing.
  for (const place of ["-225,-85,60,0", "187,-333,115,0", "-203,175,325,5", "-125,476,121,0"]) {
    await page.goto(`/town/#fly=${place}`);
    await page.waitForTimeout(700);
  }
  expect(await made()).toBe(before);
  expect(errors).toEqual([]);
});

test("after one click the view follows the mouse, until Escape", async ({ page }) => {
  const errors = await begin(page);
  const free = page.getByText("Click the picture to look around");
  await expect(free).toBeVisible();
  const before = await visitor(page);
  await page.mouse.move(600, 400);
  // Without a click nothing turns.
  await page.mouse.move(700, 400);
  expect((await visitor(page)).view).toBeCloseTo(before.view, 3);
  await page.mouse.click(700, 400);
  await expect(page.getByText("Esc gives the mouse back")).toBeVisible();
  await page.mouse.move(800, 400, { steps: 4 });
  // To the right means towards the south here: the view looked to the east.
  await expect.poll(async () => (await visitor(page)).view).toBeGreaterThan(before.view + 0.1);
  // The first Escape gives the mouse back, and the next one leads to the overview.
  await page.keyboard.press("Escape");
  await expect(free).toBeVisible();
  await expect(page.locator("html[data-mode=fly]")).toBeAttached();
  await page.waitForTimeout(500);
  await page.keyboard.press("Escape");
  await expect(page.locator("html[data-mode=overview]")).toBeAttached();
  expect(errors).toEqual([]);
});

test.describe("on a touch screen", () => {
  test.use({ hasTouch: true, viewport: { width: 900, height: 500 } });

  test("flies with the stick, looks around and rises", async ({ page, browserName }) => {
    test.skip(browserName !== "chromium", "Playwright can move fingers only in Chromium");
    const errors = await begin(page);
    // Only the street is seen, until somebody asks for the buttons.
    const ways = page.getByRole("button", { name: "Overview" });
    await expect(ways).toBeHidden();
    await page.getByRole("button", { name: "Show the buttons" }).tap();
    await expect(ways).toBeInViewport({ ratio: 1 });
    await page.getByRole("button", { name: "Hide the buttons" }).tap();
    await expect(ways).toBeHidden();
    const start = await visitor(page);
    const phone = await page.context().newCDPSession(page);
    const touch = (type: "touchStart" | "touchMove" | "touchEnd", points: [number, number][]) =>
      phone.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: points.map(([x, y], id) => ({ x, y, id })),
      });
    await touch("touchStart", [[150, 300]]);
    await touch("touchMove", [[150, 245]]);
    await doing(page, "fly");
    await expect.poll(async () => (await visitor(page)).x).toBeGreaterThan(start.x + 1);
    await touch("touchEnd", []);
    await doing(page, "hover");

    const up = (await page.getByRole("button", { name: "Up", exact: true }).boundingBox())!;
    const before = await visitor(page);
    await touch("touchStart", [[up.x + up.width / 2, up.y + up.height / 2]]);
    await expect.poll(async () => (await visitor(page)).y).toBeGreaterThan(before.y + 1);
    await touch("touchEnd", []);
    await doing(page, "hover");

    const { view } = await visitor(page);
    await touch("touchStart", [[600, 300]]);
    await touch("touchMove", [[680, 300]]);
    await touch("touchEnd", []);
    await expect.poll(async () => (await visitor(page)).view).toBeGreaterThan(view + 0.2);
    expect(errors).toEqual([]);
  });
});
