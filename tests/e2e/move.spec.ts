import { expect, type Page } from "@playwright/test";
import { test, uncovered } from "./support.ts";

const mode = (page: Page, name: string) => expect(page.locator(`html[data-mode=${name}]`));

test("flies with the keyboard alone, and Escape leads back", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/town/");
  await uncovered(page);
  await mode(page, "overview").toBeAttached();

  const fly = page.getByRole("button", { name: "Fly" });
  await expect(fly).toBeEnabled({ timeout: 20_000 });
  // Only from above, and with the drone.
  await expect(page.locator(".modes .bar button")).toHaveCount(2);
  await fly.focus();
  await page.keyboard.press("Enter");
  await mode(page, "fly").toBeAttached();
  await expect(fly).toHaveAttribute("aria-pressed", "true");
  await page.waitForTimeout(2500);
  const before = await page.locator("canvas[data-engine]").screenshot();
  await page.keyboard.down("KeyW");
  await page.waitForTimeout(1500);
  await page.keyboard.up("KeyW");
  expect(before.equals(await page.locator("canvas[data-engine]").screenshot())).toBe(false);

  await page.keyboard.press("Escape");
  await mode(page, "overview").toBeAttached();
  expect(errors).toEqual([]);
});

test("begins to fly where the address says, also with an old address", async ({ page }) => {
  for (const name of ["fly", "walk"]) {
    await page.goto(`/town/?from=${name}#${name}=-60,-75,100,0`);
    await uncovered(page);
    await mode(page, "fly").toBeAttached({ timeout: 20_000 });
  }
});

test("says why nobody can fly yet, and tries again", async ({ page }) => {
  test.setTimeout(90_000);
  // The page itself gets the streets, but the work in the background does not.
  // It would find them on the shelf of the browser, where the page puts them.
  await page.addInitScript(() => Object.defineProperty(window, "caches", { value: undefined }));
  let asked = 0;
  let isBroken = true;
  await page.context().route("**/streets.json*", (route) => {
    asked++;
    return asked > 1 && isBroken ? route.abort() : route.continue();
  });
  await page.goto("/town/");
  const alert = page.getByRole("alert").filter({ hasText: "nobody can fly yet" });
  await expect(alert).toBeVisible({ timeout: 30_000 });
  const fly = page.getByRole("button", { name: "Fly", exact: true });
  await expect(fly).toBeDisabled();
  isBroken = false;
  await alert.getByRole("button", { name: "Try again" }).click();
  await expect(fly).toBeEnabled({ timeout: 30_000 });
  await expect(alert).toBeHidden();
});
