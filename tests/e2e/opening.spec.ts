// The opening flight, and what the browser keeps for the next visit.

import { expect, test, type Page } from "@playwright/test";
import { barriers, complaints, uncovered } from "./support.ts";

// The whole town is built before the page is shown, and other tests share the computer.
test.setTimeout(90_000);

const skip = (page: Page) => page.getByRole("button", { name: "Skip" });
const bar = (page: Page) => page.getByRole("group", { name: "Ways to move" });

test("flies on the first visit, until any key is pressed", async ({ page }) => {
  const errors = complaints(page);
  await page.goto("/town/");
  await uncovered(page);
  await expect(skip(page)).toBeVisible();
  await expect(bar(page)).toBeHidden();
  // What is seen gets its name.
  await expect(page.locator(".passing[data-shown=true]")).toHaveText("Rocky plateau and hills", {
    timeout: 15_000,
  });
  expect(await barriers(page)).toEqual([]);
  // Keys that do nothing by themselves do not end it.
  await page.keyboard.press("Shift");
  await page.keyboard.press("Tab");
  await expect(skip(page)).toBeFocused();
  await page.keyboard.press("x");
  await expect(skip(page)).toBeHidden();
  await expect(bar(page)).toBeVisible();

  // The next visit begins where the flight ends, but it can be seen again.
  await page.reload();
  await uncovered(page);
  await expect(bar(page)).toBeVisible();
  await page.getByRole("button", { name: "Places" }).click();
  await page.getByRole("button", { name: "Opening flight" }).click();
  await expect(skip(page)).toBeVisible();
  await skip(page).click();
  await expect(bar(page)).toBeVisible();
  expect(errors).toEqual([]);
});

test("ends with a click, which opens nothing", async ({ page }) => {
  await page.goto("/town/");
  await uncovered(page);
  await expect(skip(page)).toBeVisible();
  await page.mouse.click(640, 300);
  await expect(bar(page)).toBeVisible();
  await expect(page.locator(".panel")).toBeHidden();
});

test("ends with the key of the search, which opens it", async ({ page }) => {
  await page.goto("/town/");
  await uncovered(page);
  await expect(skip(page)).toBeVisible();
  await page.keyboard.press("/");
  await expect(page.getByRole("searchbox")).toBeFocused();
});

test("does not fly for visitors who want less movement, or who ask for a place", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/town/");
  await uncovered(page);
  await expect(bar(page)).toBeVisible();
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/town/#orbit=20,20,28,24,780");
  await page.reload();
  await uncovered(page);
  await expect(bar(page)).toBeVisible();
});

for (const level of ["base", "high"])
  test(`needs little to begin, and almost nothing the next time: ${level}`, async ({ page }) => {
    await page.addInitScript((level) => {
      localStorage.setItem("berriane", JSON.stringify({ level, flown: true }));
    }, level);
    const errors = complaints(page);
    /** Megabytes of the files of the town, from the server and not from what the browser has. */
    let sent = 0;
    page.context().on("requestfinished", (request) => {
      if (!request.url().includes("/assets/")) return;
      void request.sizes().then(({ responseBodySize }) => (sent += responseBodySize / 1024 / 1024));
    });
    await page.goto("/town/");
    await uncovered(page);
    await expect(page.locator("html[data-quiet=yes]")).toBeAttached({ timeout: 40_000 });
    const first = sent;
    expect(first).toBeGreaterThan(1);
    expect(first).toBeLessThan(15);
    await page.reload();
    await uncovered(page);
    await expect(page.locator("html[data-quiet=yes]")).toBeAttached({ timeout: 40_000 });
    expect(sent - first).toBeLessThan(0.3);
    expect(errors).toEqual([]);
  });
