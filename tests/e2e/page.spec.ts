// The panels, the search, the map and the names: in three languages, with the keyboard alone, and with a finger.

import { expect, type Page } from "@playwright/test";
import sharp from "sharp";
import { barriers, test, uncovered } from "./support.ts";

async function open(page: Page, address = "/town/?lang=en") {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  await page.goto(address);
  await uncovered(page);
  await expect(page.locator(".top")).toBeVisible();
  return errors;
}

const LANGUAGES = {
  en: { dir: "ltr", places: "Places", find: "Berboura", found: "Old Mosque of Barbora" },
  fr: { dir: "ltr", places: "Lieux", find: "berboura", found: "Mosquée ancienne Barbora" },
  ar: { dir: "rtl", places: "الأماكن", find: "بربوره", found: "المسجد العتيق بربورة" },
};
for (const [language, { dir, places, find, found }] of Object.entries(LANGUAGES))
  test(`can be used by everybody in "${language}"`, async ({ page }) => {
    test.setTimeout(60_000);
    const errors = await open(page, `/town/?lang=${language}`);
    await expect(page.locator("html")).toHaveAttribute("lang", language);
    await expect(page.locator("html")).toHaveAttribute("dir", dir);
    expect(await barriers(page)).toEqual([]);

    const panel = page.locator(".panel");
    const buttons = page.locator(".tools button:visible");
    await expect(buttons).toHaveCount(5);
    for (const which of [0, 2, 3, 4]) {
      await buttons.nth(which).click();
      await expect(buttons.nth(which)).toHaveAttribute("aria-expanded", "true");
      await expect(panel.getByRole("heading", { level: 2 })).toBeVisible();
      if (which === 4) await expect(panel.locator(".credits li").first()).toBeVisible();
      expect(await barriers(page)).toEqual([]);
    }
    await buttons.nth(0).click();
    await expect(panel.getByRole("heading", { level: 2 })).toHaveText(places);
    await page.getByRole("searchbox").fill(find);
    await panel.locator(".places button").first().click();
    await expect(panel.getByRole("heading", { level: 2 })).toHaveText(found);
    expect(await barriers(page)).toEqual([]);
    // The panel stands where a text ends in this language.
    const box = (await panel.boundingBox())!;
    if (dir === "rtl") expect(box.x).toBeLessThan(40);
    else expect(box.x + box.width).toBeGreaterThan(1240);
    expect(errors).toEqual([]);
  });

test("leads with the keyboard alone from the search to the door of the mosque", async ({
  page,
}) => {
  const errors = await open(page);
  await page.keyboard.press("/");
  await expect(page.getByRole("searchbox")).toBeFocused();
  // These letters would walk, fly and change the view elsewhere.
  await page.keyboard.type("wasdv i");
  await expect(page.getByRole("searchbox")).toHaveValue("wasdv i");
  await expect(page.locator("html[data-mode=overview]")).toBeAttached();
  await page.getByRole("searchbox").fill("barbora");
  await page.keyboard.press("Enter");
  const title = page.getByRole("heading", { level: 2 });
  await expect(title).toHaveText("Old Mosque of Barbora");
  await expect(title).toBeFocused();
  // Its name hangs over it, in the part that the panel leaves free.
  const name = page.locator(".name-pin[aria-current=true]");
  await expect(name).toBeVisible();
  await page.waitForTimeout(2500);
  const [at, panel] = [(await name.boundingBox())!, (await page.locator(".panel").boundingBox())!];
  expect(at.x + at.width).toBeLessThan(panel.x);

  const before = page.getByRole("button", { name: "Stand before it" });
  await expect(before).toBeEnabled({ timeout: 20_000 });
  await before.focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("html[data-mode=walk]")).toBeAttached();
  const spot = () =>
    page.evaluate(() => (document.documentElement.dataset.at ?? "").split(" ").map(Number));
  await expect.poll(async () => (await spot()).length).toBe(3);
  const [x, , z] = (await spot()) as [number, number, number];
  expect(Math.hypot(x - 80, z + 135)).toBeLessThan(40);

  // The first Escape closes the panel, and the next one leads back to the overview.
  await page.keyboard.press("Escape");
  await expect(page.locator(".panel")).toHaveCount(0);
  await expect(page.locator("html[data-mode=walk]")).toBeAttached();
  // Whoever stands before it can open the panel again.
  await expect(page.locator(".nearby")).toBeVisible();
  await page.keyboard.press("i");
  await expect(title).toHaveText(/Barbora|minaret/);
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await expect(page.locator("html[data-mode=overview]")).toBeAttached();
  expect(errors).toEqual([]);
});

test("reaches every button with the Tab key, and gives the keyboard back", async ({ page }) => {
  await open(page);
  const names = new Set<string>();
  for (let i = 0; i < 60; i++) {
    await page.keyboard.press("Tab");
    names.add(
      await page.evaluate(() => {
        const one = document.activeElement as HTMLElement;
        return one.getAttribute("aria-label") ?? (one.innerText || (one as HTMLInputElement).value);
      }),
    );
  }
  for (const name of [
    "Overview",
    "Places",
    "Map",
    "How sure?",
    "Settings",
    "About",
    "Account",
    "Old minaret",
  ])
    expect([...names], name).toContain(name);
  const settings = page.getByRole("button", { name: "Settings" });
  await settings.focus();
  await page.keyboard.press("Enter");
  await expect(page.locator(".panel")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(settings).toBeFocused();
});

test("opens a landmark by a click on it, and not by dragging the town", async ({ page }) => {
  // From steeply above, so its minaret is never in front of the mosque, however far the town turns.
  await open(page, "/town/?lang=en&#orbit=80,-148,40,75,160");
  await expect(page.locator("html[data-quiet=yes]")).toBeAttached({ timeout: 40_000 });
  // The names would lie over it.
  await page.evaluate(() =>
    document.querySelectorAll<HTMLElement>(".names").forEach((one) => (one.style.display = "none")),
  );
  await page.mouse.move(640, 360);
  await page.mouse.down();
  await page.mouse.move(700, 360, { steps: 5 });
  await page.mouse.up();
  await expect(page.locator(".panel")).toHaveCount(0);
  await page.mouse.click(640, 360);
  await expect(page.getByRole("heading", { level: 2 })).toHaveText(/Barbora/);
});

test("colours the town by what is known", async ({ page }) => {
  const errors = await open(page, "/town/?lang=en&light=midday");
  await expect(page.locator("html[data-quiet=yes]")).toBeAttached({ timeout: 40_000 });
  const picture = async () => {
    const box = { x: 420, y: 200, width: 400, height: 400 };
    const { channels } = await sharp(await page.screenshot({ clip: box })).stats();
    return channels.slice(0, 3).map(({ mean }) => mean) as [number, number, number];
  };
  await page.getByRole("button", { name: "How sure?" }).click();
  const [red, , blue] = await picture();
  const colours = page.getByRole("switch", { name: "Colour the town" });
  await colours.check();
  await page.waitForTimeout(500);
  const [r, , b] = await picture();
  // Most houses follow a rule, which is yellow.
  expect(r / b).toBeGreaterThan((red / blue) * 1.25);
  await colours.uncheck();
  await page.waitForTimeout(500);
  expect(Math.abs((await picture())[0] - red)).toBeLessThan(2);
  expect(errors).toEqual([]);
});

test("remembers the language, and says what is not known", async ({ page }) => {
  await open(page);
  await page.getByRole("button", { name: "Settings" }).click();
  await page.getByRole("radio", { name: "Français" }).check();
  await expect(page.getByRole("heading", { level: 2 })).toHaveText("Réglages");
  await page.goto("/town/");
  await expect(page.getByRole("button", { name: "Lieux" })).toBeVisible({ timeout: 20_000 });
  await page.getByRole("button", { name: "Lieux" }).click();
  await page.getByRole("searchbox").fill("cheikh amer est");
  await page.keyboard.press("Enter");
  // Its place is not known, so nobody is led anywhere.
  await expect(page.locator(".badges [data-level='1']").first()).toBeVisible();
  await expect(page.locator(".actions button")).toHaveCount(0);
});

test.describe("on a small screen", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 780 } });

  test("fits, and shows a place above its panel", async ({ page }) => {
    const errors = await open(page);
    expect(await barriers(page)).toEqual([]);
    await page.getByRole("button", { name: "Places" }).tap();
    // The keyboard of the phone would cover the list.
    await expect(page.getByRole("searchbox")).not.toBeFocused();
    await page.locator(".places button", { hasText: "Old Mosque of Barbora" }).tap();
    await page.waitForTimeout(2800);
    const name = (await page.locator(".name-pin[aria-current=true]").boundingBox())!;
    const panel = (await page.locator(".panel").boundingBox())!;
    expect(name.y + name.height).toBeLessThan(panel.y);
    expect(name.y).toBeGreaterThan(100);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
    expect(await barriers(page)).toEqual([]);
    expect(errors).toEqual([]);
  });
});
