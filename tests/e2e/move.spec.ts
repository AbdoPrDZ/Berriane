import { expect, type Page } from "@playwright/test";
import { test, uncovered } from "./support.ts";

const mode = (page: Page, name: string) => expect(page.locator(`html[data-mode=${name}]`));

test("walks and flies with the keyboard alone, and Escape leads back", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/town/");
  await uncovered(page);
  await mode(page, "overview").toBeAttached();

  const walk = page.getByRole("button", { name: "Walk" });
  await expect(walk).toBeEnabled({ timeout: 20_000 });
  await walk.focus();
  await page.keyboard.press("Enter");
  await mode(page, "walk").toBeAttached();
  await expect(walk).toHaveAttribute("aria-pressed", "true");
  await page.waitForTimeout(2500);
  const before = await page.locator("canvas[data-engine]").screenshot();
  await page.keyboard.down("KeyW");
  await page.waitForTimeout(1500);
  await page.keyboard.up("KeyW");
  expect(before.equals(await page.locator("canvas[data-engine]").screenshot())).toBe(false);

  await page.keyboard.press("Escape");
  await mode(page, "overview").toBeAttached();
  await page.getByRole("button", { name: "Fly" }).focus();
  await page.keyboard.press("Enter");
  await mode(page, "fly").toBeAttached();
  await page.keyboard.press("Escape");
  await mode(page, "overview").toBeAttached();
  expect(errors).toEqual([]);
});

test("begins to walk where the address says", async ({ page }) => {
  await page.goto("/town/#walk=-60,-75,100,0");
  await uncovered(page);
  await mode(page, "walk").toBeAttached({ timeout: 20_000 });
});

test("says why nobody can walk yet, and tries again", async ({ page }) => {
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
  const alert = page.getByRole("alert").filter({ hasText: "nobody can walk yet" });
  await expect(alert).toBeVisible({ timeout: 30_000 });
  const walk = page.getByRole("button", { name: "Walk", exact: true });
  await expect(walk).toBeDisabled();
  isBroken = false;
  await alert.getByRole("button", { name: "Try again" }).click();
  await expect(walk).toBeEnabled({ timeout: 30_000 });
  await expect(alert).toBeHidden();
});
