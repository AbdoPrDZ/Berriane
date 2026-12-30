// Photographs and models from people, and the pages for everybody, with the real server and an empty database. Needs `npm run db`.

import type { AddressInfo } from "node:net";
import { expect, type Browser, type Page } from "@playwright/test";
import sharp from "sharp";
import type { Role } from "../../ui/src/data/account.ts";
import { start, type Town } from "../server/support.ts";
import { block } from "../support/glb.ts";
import { barriers, test } from "./support.ts";

let town: Town;
let port: number;
test.beforeAll(async ({ baseURL }) => {
  town = await start(baseURL);
  await town.app.listen({ port: 0, host: "127.0.0.1" });
  port = (town.app.server.address() as AddressInfo).port;
});
test.afterAll(() => town.end());

async function open(page: Page, address: string) {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.route("**/api/**", async (route) => {
    const to = new URL(route.request().url());
    to.port = String(port);
    await route.fulfill({ response: await route.fetch({ url: to.href }) });
  });
  await page.goto(address);
  await expect(page.locator("h1")).toBeVisible();
  return errors;
}
/** A page of somebody who is signed in already. */
async function as(browser: Browser, baseURL: string, name: string, role: Role) {
  const { session } = await town.join(name, role);
  const context = await browser.newContext({ baseURL });
  await context.addCookies([{ name: "berriane", value: session, url: baseURL }]);
  return context.newPage();
}
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const fits = async (page: Page) => {
  expect(await barriers(page)).toEqual([]);
  const [wide, inside] = await page.evaluate(() => {
    const { clientWidth, scrollWidth } = document.documentElement;
    return [clientWidth, scrollWidth];
  });
  expect(inside).toBeLessThanOrEqual(wide);
};
const photo = (red: number) =>
  sharp({
    create: { width: 3000, height: 1500, channels: 3, background: { r: red, g: 90, b: 40 } },
  })
    .png()
    .toBuffer();

test("photographs go from anybody to the team", async ({ page, browser, baseURL }) => {
  test.setTimeout(90_000);
  const errors = await open(page, "/contribute/?lang=en#landmark=town-hall");
  await expect(page.getByLabel("Landmark", { exact: true })).toHaveValue("town-hall");
  await expect(page.getByText("Chosen: Town hall")).toBeVisible();
  await expect(page.getByText("You can send without an account")).toBeVisible();
  await page.getByLabel(/I made this/).check();
  await button(page, "Send").click();
  await expect(page.getByText("Please choose photographs first.")).toBeVisible();

  await page.getByLabel("Choose photographs").setInputFiles([
    { name: "front.png", mimeType: "image/png", buffer: await photo(200) },
    { name: "side.png", mimeType: "image/png", buffer: await photo(100) },
    { name: "text.png", mimeType: "image/png", buffer: Buffer.from("no picture") },
  ]);
  await expect(page.locator(".thumbs img")).toHaveCount(2);
  await expect(page.getByRole("alert").filter({ hasText: "text.png" })).toBeVisible();
  await button(page, "Remove side.png").click();
  await expect(page.locator(".thumbs img")).toHaveCount(1);
  await page.getByLabel("What does it show?").fill("The front, seen from the road.");
  await page.getByLabel("When was it taken?").fill("2025");
  expect(await barriers(page)).toEqual([]);
  await button(page, "Send").click();
  await expect(page.getByRole("dialog")).toContainText("Thank you!");
  await page.keyboard.press("Escape");
  await expect(page.locator(".thumbs img")).toHaveCount(0);

  const auditor = await as(browser, baseURL!, "looks", "auditor");
  await open(auditor, "/dashboard/?lang=en#review");
  const card = auditor.locator("article");
  await expect(card).toContainText("Town hall");
  await expect(card).toContainText("Without an account");
  await expect(card).toContainText("Taken: 2025");
  // It was made smaller on the way.
  // The list has the small one, and the whole one comes when somebody looks at it.
  const wide = (img: HTMLImageElement) => img.naturalWidth;
  await expect.poll(() => card.locator("img").evaluate(wide)).toBe(480);
  await card.locator(".thumbs button").click();
  const large = auditor.getByRole("dialog").locator("img");
  await expect.poll(() => large.evaluate(wide)).toBe(2560);
  await auditor.keyboard.press("Escape");
  await expect(auditor.getByRole("dialog")).toHaveCount(0);
  await fits(auditor);
  await auditor.context().close();
  expect(errors).toEqual([]);
});

test("a model is made after the request, checked, sent, accepted and built", async ({
  page: unused,
  browser,
  baseURL,
}) => {
  test.setTimeout(180_000);
  await unused.close();
  const page = await as(browser, baseURL!, "maker", "contributor");
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  const errors = await open(page, "/contribute/?lang=en");
  await page.getByText("3D model", { exact: true }).click();
  await expect(page.getByText("Please choose the building first.")).toBeVisible();
  await page.getByLabel("Landmark", { exact: true }).selectOption("Town hall");
  await button(page, "Copy the request").click();
  await expect(page.getByText("Copied").first()).toBeVisible();
  const request = await page.evaluate(() => navigator.clipboard.readText());
  expect(request).toContain("town-hall.glb");
  expect(request).toContain("What we know about its look: A main building with a flat roof");
  expect(request).toContain("Talk to me in English");

  const give = (name: string, buffer: Buffer) =>
    page
      .getByLabel("Choose the 3D model")
      .setInputFiles({ name, mimeType: "model/gltf-binary", buffer });
  await give("far.glb", block([400, 300, 400]));
  await expect(page.locator(".sentences")).toContainText("The unit has to be one metre");
  await button(page, "Copy the sentences").click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain("correct it");
  await page.getByLabel(/I made this/).check();
  await button(page, "Send").click();
  await expect(page.getByText("Please choose a model first that can be used.")).toBeVisible();

  // As wide and deep as the ground of the town hall in the request.
  const corners = [...request.matchAll(/\| \((-?[\d.]+), (-?[\d.]+)\) \| \(/g)];
  const reach = (k: 1 | 2) => {
    const all = corners.map((one) => Number(one[k]));
    return Math.max(...all) - Math.min(...all);
  };
  await give("town-hall.glb", block([reach(1), 8, reach(2)]));
  await expect(page.getByText("This file can be used.")).toBeVisible();
  await expect(page.locator(".sentences")).toHaveCount(0);
  await expect(page.locator(".model-view canvas")).toBeVisible({ timeout: 30_000 });
  await expect(page.locator(".model-view")).toHaveAttribute("aria-busy", "false");
  expect(await barriers(page)).toEqual([]);
  await button(page, "Send").click();
  await page.getByRole("link", { name: "See what becomes of it" }).click();
  await expect(page.locator("article")).toContainText("Received");

  const auditor = await as(browser, baseURL!, "decider", "auditor");
  await open(auditor, "/dashboard/?lang=en#review");
  const card = auditor.locator("article").filter({ hasText: "From maker" });
  await button(auditor, "Look at it in 3D").click();
  const dialog = auditor.getByRole("dialog");
  await expect(dialog.locator(".model-view canvas")).toBeVisible({ timeout: 30_000 });
  await auditor.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await card.getByRole("button", { name: "Accept", exact: true }).click();
  await dialog.getByLabel("Words to the sender").fill("Thank you, it fits well.");
  await dialog.getByRole("button", { name: "Accept", exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await expect(card.locator(".status")).toHaveText("Accepted");

  const developer = await as(browser, baseURL!, "builder", "developer");
  await open(developer, "/dashboard/?lang=en#review");
  const [file] = await Promise.all([
    developer.waitForEvent("download"),
    developer.getByRole("link", { name: /^Download/ }).click(),
  ]);
  expect(file.suggestedFilename()).toMatch(/\.glb$/);
  await button(developer, "It is built into the town").click();
  await developer
    .getByRole("dialog")
    .getByRole("button", { name: "It is built into the town" })
    .click();
  await expect(developer.locator(".status")).toHaveText("Built into the town");

  await page.reload();
  await expect(page.locator("article")).toContainText("Built into the town");
  await expect(page.locator("blockquote")).toHaveText("Thank you, it fits well.");

  // Everybody may know who it was, once they say so.
  await page.goto("/dashboard/#mine");
  await page.getByLabel("Show my name to everybody").click();
  await expect(page.getByLabel("Show my name to everybody")).toBeChecked();
  town.forget();
  await page.goto("/");
  await expect(page.locator(".helpers")).toContainText("maker");
  await expect(page.locator(".helpers")).toContainText("Accepted contributions: 1");
  await expect(page.locator(".public-numbers")).toContainText("Built into the town");
  await fits(page);
  expect(errors).toEqual([]);
  for (const one of [page, auditor, developer]) await one.context().close();
});

test("a house is chosen on the map, also with the keyboard", async ({ page }) => {
  await open(page, "/contribute/?lang=en");
  const map = page.getByRole("application");
  await map.focus();
  for (const key of ["+", "+", "+", "+", "ArrowLeft", "ArrowUp"]) await page.keyboard.press(key);
  await page.keyboard.press("Enter");
  const said = page.getByText(/^Chosen: /);
  await expect(said).toBeVisible();
  const before = await said.textContent();
  await map.click({ position: { x: 40, y: 60 } });
  await expect(said).not.toHaveText(before!);
});

test("several buildings that share walls are sent together", async ({ page, browser, baseURL }) => {
  test.setTimeout(90_000);
  const errors = await open(page, "/contribute/?lang=en#landmark=old-minaret");
  const list = page.getByLabel("Landmark", { exact: true });
  const chosen = page.locator(".buildings li");
  const said = page.getByText(/^Chosen: /);
  const trouble = page.getByRole("alert").filter({ hasText: /\w/ });
  await page.getByLabel("Several buildings that share walls").check();
  await expect(page.getByText("Can be added", { exact: true })).toBeVisible();
  await list.selectOption("town-hall");
  await expect(trouble).toContainText("shares no wall");
  await expect(said).toHaveText("Chosen: Old minaret");
  await list.selectOption("barbora-mosque");
  await expect(trouble).toHaveCount(0);
  await expect(said).toHaveText("Chosen: Buildings that share walls: 2");
  await expect(chosen).toHaveCount(2);
  await fits(page);
  await chosen.nth(1).getByRole("button").click();
  await expect(said).toHaveText("Chosen: Old minaret");
  await list.selectOption("barbora-mosque");
  await expect(chosen).toHaveCount(2);

  await page.getByText("3D model", { exact: true }).click();
  await button(page, "Show the request").click();
  await expect(page.getByRole("dialog").locator("textarea")).toHaveValue(
    /These are 2 buildings that share walls/,
  );
  await page.keyboard.press("Escape");
  await page
    .getByLabel("Choose the 3D model")
    .setInputFiles({ name: "both.glb", mimeType: "model/gltf-binary", buffer: block() });
  await expect(page.getByText("This file can be used.")).toBeVisible();
  await page.getByLabel(/I made this/).check();
  await button(page, "Send").click();
  await expect(page.getByRole("dialog")).toContainText("Thank you!");

  const auditor = await as(browser, baseURL!, "sees.both", "auditor");
  await open(auditor, "/dashboard/?lang=en#review");
  const card = auditor.locator("article").filter({ hasText: "Buildings that share walls: 2" });
  await expect(card.locator(".buildings li")).toHaveCount(2);
  await expect(card.locator(".buildings")).toContainText("Old minaret");
  await card.getByRole("button", { name: "Look at it in 3D" }).click();
  await expect(auditor.getByRole("dialog").locator(".model-view")).toHaveAttribute(
    "aria-busy",
    "false",
    { timeout: 30_000 },
  );
  await auditor.keyboard.press("Escape");
  await fits(auditor);
  await auditor.context().close();
  expect(errors).toEqual([]);
});

test("a position of a map leads to its building", async ({ page }) => {
  await open(page, "/contribute/?lang=en");
  await page.getByText("Position from Google Maps").click();
  const field = page.getByLabel("Link or numbers");
  const show = button(page, "Show it on the map");
  const trouble = page.getByRole("alert").filter({ hasText: /\w/ });
  for (const [text, said] of [
    ["somewhere", "There is no position in this text"],
    ["48.8584, 2.2945", "not in Berriane"],
  ] as const) {
    await field.fill(text);
    await show.click();
    await expect(trouble).toContainText(said);
  }
  await field.fill("https://www.google.com/maps/place/x/@32.8,3.7,17z/data=!3d32.83122!4d3.76574");
  await field.press("Enter");
  await expect(page.getByText("Chosen: Old minaret")).toBeVisible();
  await expect(trouble).toHaveCount(0);
});

test("the pages change without loading anew, and the way back works", async ({ page }) => {
  await open(page, "/?lang=en");
  await page.evaluate(() => Object.assign(window, { still: true }));
  const menu = page.getByRole("navigation", { name: "Pages" });
  await menu.getByRole("link", { name: "Guide" }).click();
  await expect(page.locator("h1")).toHaveText("Guide");
  await expect(page.locator("h1")).toBeFocused();
  await expect(page).toHaveURL(/\/guide\/$/);
  await menu.getByRole("link", { name: "Questions" }).click();
  await expect(page.locator("h1")).toHaveText("Questions");
  await page.goBack();
  await expect(page.locator("h1")).toHaveText("Guide");
  expect(await page.evaluate(() => "still" in window)).toBe(true);
  // The address alone leads there, too.
  await page.reload();
  await expect(page.locator("h1")).toHaveText("Guide");
});

test("a computer without animations gets a picture, and the flight for whoever asks", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page, "/?lang=en");
  const canvas = page.locator("main canvas");
  await expect(page.locator("html")).toHaveAttribute("data-calm", "yes");
  await expect(canvas).toHaveCSS("opacity", "0");
  await button(page, "Play the 3D flight").click();
  await expect(page.locator("html")).toHaveAttribute("data-calm", "no");
  await expect(canvas).toHaveCSS("opacity", "1", { timeout: 30_000 });
  // It is remembered, and can be taken back.
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-calm", "no");
  await page.getByLabel("Animations").uncheck();
  await expect(page.locator("html")).toHaveAttribute("data-calm", "yes");
});

test("the first visit begins with the sign, and the next page does not", async ({ browser }) => {
  // Without the memory of the other tests.
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.route("**/api/**", (route) => route.abort());
  await page.goto("/", { waitUntil: "commit" });
  const sign = page.locator("#cover");
  await expect(sign).toBeVisible();
  await expect(sign).toContainText("آت إبرڨان");
  await page.waitForTimeout(1200);
  await expect(sign).toBeVisible();
  await expect(sign).toBeHidden({ timeout: 15_000 });
  await page.goto("/guide/");
  await expect(sign).toBeHidden({ timeout: 2_000 });
  await context.close();
});

test("a super administrator says until when the server is paid, and everybody sees it", async ({
  page,
  browser,
  baseURL,
}) => {
  const chief = await as(browser, baseURL!, "payer", "super-admin");
  await open(chief, "/dashboard/?lang=en#server");
  await expect(chief.getByRole("meter")).toBeVisible();
  await chief.getByLabel("Last day that is paid").fill("2999-01-31");
  await button(chief, "Save").click();
  await expect(chief.locator(".paid")).toContainText("31 Jan 2999");
  await fits(chief);
  await chief.context().close();
  await open(page, "/?lang=en");
  await expect(page.locator(".alive .paid")).toContainText("31 Jan 2999");
  await expect(page.locator(".alive")).toContainText("This is the current state of the server");
  await fits(page);
});

test("with a full disk nothing can be sent, and the page says so", async ({ page }) => {
  await open(page, "/guide/?lang=en");
  await page.route("**/api/public", async (route) => {
    const answer = await route.fetch({ url: `http://127.0.0.1:${port}/api/public` });
    const said = (await answer.json()) as { server: object };
    await route.fulfill({
      json: { ...said, server: { ...said.server, percent: 98, takesFiles: false } },
    });
  });
  await page.goto("/contribute/?lang=en");
  await expect(page.getByRole("alert").first()).toContainText("no room for more files");
  await expect(button(page, "Send")).toBeDisabled();
  await page.goto("/?lang=en");
  await expect(page.locator(".server")).toContainText("no room for more files");
  await fits(page);
});

test("a message reaches the administrator", async ({ page, browser, baseURL }) => {
  await open(page, "/contact/?lang=en");
  await page.getByLabel("Your message").fill("The arch is on the wrong side.");
  await page.getByLabel("How can we answer you?").fill("0555 00 00 00");
  await button(page, "Send the message").click();
  await expect(page.getByText("Your message has arrived")).toBeVisible();
  const admin = await as(browser, baseURL!, "chief", "admin");
  await open(admin, "/dashboard/?lang=en#messages");
  await expect(admin.locator("article")).toContainText("The arch is on the wrong side.");
  await button(admin, "It is done").click();
  await expect(button(admin, "Open it again")).toBeVisible();
  await fits(admin);
  await admin.context().close();
});

for (const language of ["en", "fr", "ar"])
  test(`the pages for everybody in "${language}", also on a telephone`, async ({ page }) => {
    test.setTimeout(60_000);
    await page.setViewportSize({ width: 375, height: 667 });
    const errors = await open(page, "/");
    await page.locator("header button[aria-haspopup=dialog]").click();
    await page.getByRole("dialog").locator(`.languages [lang=${language}]`).click();
    for (const path of ["", "contribute/", "guide/", "faq/", "about/", "contact/"]) {
      await page.goto(`/${path}`);
      await expect(page.locator("html")).toHaveAttribute("lang", language);
      await expect(page.locator("h1")).toBeVisible();
      if (path === "contribute/") await expect(page.locator("canvas")).toBeVisible();
      await fits(page);
    }
    expect(errors).toEqual([]);
  });

test("old links to a view lead to the town, and without the server the home page still works", async ({
  page,
}) => {
  await page.route("**/api/**", (route) => route.abort());
  await page.goto("/?lang=en");
  await expect(page.getByRole("link", { name: "Enter the town" }).first()).toBeVisible();
  await expect(page.locator(".public-numbers")).toHaveCount(0);
  await expect(page.locator(".server")).toHaveCount(0);
  await expect(page.locator(".alive")).toContainText("github.com/AbdoPrDZ/Berriane");
  await page.goto("about:blank");
  await page.goto("/?light=sunset#orbit=20,20,28,24,780");
  await expect(page).toHaveURL(/\/town\/\?light=sunset#orbit=/);
});
