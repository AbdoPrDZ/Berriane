// Signing in and the dashboard, with the real server and an empty database of its own. Needs `npm run db`.

import type { AddressInfo } from "node:net";
import { expect, type Page } from "@playwright/test";
import sharp from "sharp";
import { createLink } from "../../server/accounts.ts";
import type { Role } from "../../ui/src/data/account.ts";
import { PASSWORD, start, type Town } from "../server/support.ts";
import { barriers, test, uncovered } from "./support.ts";

let town: Town;
let port: number;
test.beforeAll(async ({ baseURL }) => {
  town = await start(baseURL);
  await town.app.listen({ port: 0, host: "127.0.0.1" });
  port = (town.app.server.address() as AddressInfo).port;
});
test.afterAll(() => town.end());

/** Leads what the page asks for to our server. The browser keeps the cookie as usual. */
async function connect(page: Page) {
  await page.route("**/api/**", async (route) => {
    const address = new URL(route.request().url());
    address.port = String(port);
    await route.fulfill({ response: await route.fetch({ url: address.href }) });
  });
}
async function open(page: Page, address = "/account/?lang=en") {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await connect(page);
  await page.goto(address);
  await expect(page.locator("h1")).toBeVisible();
  return errors;
}
const invite = async (role: Role, name = "Guest") =>
  (await createLink(town.sql, null, { kind: "invitation", name, role })).secret;
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
/** On a telephone the languages stand in the menu. */
async function chooseLanguage(page: Page, language: string) {
  await page.locator("header button[aria-haspopup=dialog]").click();
  await page.getByRole("dialog").locator(`.languages [lang=${language}]`).click();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
}
const title = (page: Page) => page.getByRole("heading", { level: 1 });

async function signIn(page: Page, username: string, password = PASSWORD) {
  await page.getByLabel("User name").fill(username);
  await page.getByLabel("Password").fill(password);
  await page.keyboard.press("Enter");
}

test("an administrator invites somebody, who joins, signs out and comes back", async ({
  page,
  browser,
}) => {
  test.setTimeout(60_000);
  const errors = await open(page, `/account/?lang=en#link=${await invite("admin", "Nouh")}`);
  // The secret is neither on the screen nor in the history.
  expect(page.url()).not.toContain("link=");
  await expect(page.getByText("You are invited to Berriane as: Administrator")).toBeVisible();
  await expect(page.getByLabel("Name to show")).toHaveValue("Nouh");
  await page.getByLabel("User name").fill("the.first");
  await page.getByLabel("New password").fill("password12345");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("alert")).toContainText("easy to guess");
  await page.getByLabel("New password").fill(PASSWORD);
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/dashboard\/$/);
  await expect(title(page)).toHaveText("Overview");
  await expect(page.locator("main")).toContainText("Welcome, Nouh");
  await expect(page.locator(".numbers li").first()).toContainText("1");
  await expect(page.locator(".rows")).toContainText("Joined with an invitation");
  expect(await barriers(page)).toEqual([]);

  await page.getByRole("link", { name: "Invitations", exact: true }).click();
  await expect(title(page)).toBeFocused();
  await expect(page).toHaveTitle("Invitations · At Bergan");
  await button(page, "Invite").first().click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("For whom").fill("Aïcha");
  // Only super administrators can give that role.
  await expect(dialog.getByLabel("Role").locator("option")).toHaveCount(4);
  await dialog.getByLabel("Role").selectOption("Auditor");
  await dialog.getByRole("button", { name: "Make a link" }).click();
  const link = await dialog.getByRole("textbox", { name: "Link", exact: true }).inputValue();
  expect(link).toMatch(/^http:\/\/localhost:\d+\/account\/#link=[\w-]{43}$/);
  expect(await barriers(page)).toEqual([]);
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(page.locator(".rows")).toContainText("Aïcha");
  expect(await barriers(page)).toEqual([]);

  const other = await browser.newContext();
  const guest = await other.newPage();
  await open(guest, link.replace("/#", "/?lang=en#"));
  await guest.getByLabel("User name").fill("عائشة");
  await guest.getByLabel("New password").fill(PASSWORD);
  await button(guest, "Make the account").click();
  await expect(guest.locator("main")).toContainText("Auditor.");
  // Nothing for administrators, also not by its address.
  await expect(guest.locator(".parts a")).toHaveText([
    "Overview",
    "Contributions",
    "What I sent",
    "My account",
  ]);
  await guest.evaluate(() => (location.hash = "people"));
  await expect(title(guest)).toHaveText("Overview");
  await button(guest, "Sign out").click();
  await guest.getByRole("dialog").getByRole("button", { name: "Sign out" }).click();
  await expect(guest).toHaveURL(/\/account\/$/);
  // Whoever is not signed in does not get to the dashboard.
  await guest.goto("/dashboard/?lang=en");
  await expect(guest).toHaveURL(/\/account\/$/);
  // The language is only remembered when it is chosen.
  await button(guest, "EN English").click();
  await signIn(guest, "عائشة", "not this one");
  await expect(guest.getByRole("alert")).toContainText("not right");
  await signIn(guest, "عائشة");
  await guest.getByRole("link", { name: "My account" }).click();
  await guest.getByLabel("Name to show").fill("Aïcha B.");
  await button(guest, "Save").click();
  await expect(guest.getByText("Saved").first()).toBeVisible();

  // The administrator changes the role, and archives.
  await page.getByRole("link", { name: "People", exact: true }).click();
  await page.getByRole("searchbox").fill("عائ");
  await expect(page.getByText("Accounts: 1")).toBeVisible();
  await page.getByRole("button", { name: /Aïcha B\./ }).click();
  await dialog.getByLabel("Role").selectOption("Developer");
  expect(await barriers(page)).toEqual([]);
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.locator(".person")).toContainText("Developer");
  expect(await barriers(page)).toEqual([]);
  await page.getByRole("button", { name: /Aïcha B\./ }).click();
  await dialog.getByRole("button", { name: "Archive" }).click();
  await page.getByRole("button", { name: "Yes, archive it" }).click();
  await expect(page.locator(".person")).toContainText("Archived since");
  await expect(dialog).toHaveCount(0);

  // The guest notices with the next thing they do.
  await button(guest, "Save").click();
  await expect(guest).toHaveURL(/\/account\/$/);
  await signIn(guest, "عائشة");
  await expect(guest.getByRole("alert")).toContainText("archived");
  await page.getByRole("button", { name: /Aïcha B\./ }).click();
  await dialog.getByRole("button", { name: "Bring back" }).click();
  await expect(page.locator(".person")).not.toContainText("Archived since");
  await signIn(guest, "عائشة");
  await expect(guest.locator("main")).toContainText("Developer.");
  await other.close();
  expect(errors).toEqual([]);
});

test("somebody adds a picture, and an administrator takes it away", async ({ page, browser }) => {
  const errors = await open(page, `/account/?lang=en#link=${await invite("contributor", "Tala")}`);
  await page.getByLabel("User name").fill("tala");
  await page.getByLabel("New password").fill(PASSWORD);
  await page.keyboard.press("Enter");
  await page.getByRole("link", { name: "My account" }).click();
  const field = page.getByLabel("Add a picture of me");
  const picture = (buffer: Buffer) => ({ name: "me.png", mimeType: "image/png", buffer });
  await field.setInputFiles(picture(Buffer.from("no picture")));
  await expect(page.getByRole("alert").first()).toContainText("cannot be used");
  // Wide, green in the middle and red at the sides: only the middle stays.
  const middle = await sharp({
    create: { width: 300, height: 300, channels: 3, background: "#00a000" },
  })
    .extend({ left: 300, right: 300, background: "#d00000" })
    .png()
    .toBuffer();
  await field.setInputFiles(picture(middle));
  const face = page.locator("main .face");
  await expect(face).toBeVisible();
  const [wide, colour] = await face.evaluate(async (one: HTMLImageElement) => {
    await one.decode();
    const to = document.createElement("canvas").getContext("2d")!;
    to.drawImage(one, 0, 0);
    return [one.naturalWidth, [...to.getImageData(3, 128, 1, 1).data]] as const;
  });
  expect(wide).toBe(256);
  expect(colour[1]).toBeGreaterThan(120);
  expect(colour[0]).toBeLessThan(60);
  expect(await barriers(page)).toEqual([]);
  await page.screenshot({ path: "test-results/face.png" });

  const chief = await town.join("picture.chief", "admin");
  const other = await browser.newContext();
  const admin = await other.newPage();
  await open(admin);
  await signIn(admin, "picture.chief");
  expect(chief.role).toBe("admin");
  await admin.getByRole("link", { name: "People", exact: true }).click();
  await admin.getByRole("button", { name: /Tala/ }).click();
  const dialog = admin.getByRole("dialog");
  await expect(dialog.locator(".face")).toBeVisible();
  expect(await barriers(admin)).toEqual([]);
  await button(admin, "Remove the picture").click();
  await expect(dialog.locator(".face")).toHaveCount(0);
  await other.close();
  // Here it is seen after the page is opened again.
  await page.reload();
  await expect(page.getByLabel("Add a picture of me")).toBeAttached();
  expect(errors).toEqual([]);
});

test("a link for a new password, and one that is used already", async ({ page }) => {
  const person = await town.join("forgot.it");
  const { secret } = await createLink(town.sql, null, { kind: "password", person: person.id });
  await open(page);
  // Pasted into a page that is open already.
  await page.evaluate((one) => (location.hash = one), `#link=${secret}`);
  await expect(page.getByText("New password for forgot.it")).toBeVisible();
  await page.getByLabel("New password").fill("a new and longer sentence");
  await button(page, "Save the password").click();
  await expect(title(page)).toHaveText("Overview");
  await page.goto(`/account/#link=${secret}`);
  await expect(page.getByRole("alert")).toContainText("does not work any more");
  // Still signed in, so this leads back.
  await button(page, "Not now").click();
  await expect(title(page)).toHaveText("Overview");
  // The account can be archived by its owner, who is asked twice.
  await page.getByRole("link", { name: "My account" }).click();
  await button(page, "Archive my account").click();
  await button(page, "Cancel").click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await button(page, "Archive my account").click();
  await button(page, "Yes, archive it").click();
  await expect(button(page, "Sign in")).toBeVisible();
});

for (const [language, dir] of [
  ["en", "ltr"],
  ["fr", "ltr"],
  ["ar", "rtl"],
] as const)
  test(`every part can be used by everybody in "${language}", also on a telephone`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    const errors = await open(page, "/account/");
    await chooseLanguage(page, language);
    await expect(page.locator("html")).toHaveAttribute("lang", language);
    await expect(page.locator("html")).toHaveAttribute("dir", dir);
    const fits = async () => {
      expect(await barriers(page)).toEqual([]);
      const [wide, inside] = await page.evaluate(() => {
        const { clientWidth, scrollWidth } = document.documentElement;
        return [clientWidth, scrollWidth];
      });
      expect(inside).toBeLessThanOrEqual(wide);
    };
    const fields = page.locator("main input:visible");
    await expect(fields).toHaveCount(2);
    await fits();
    const secret = await invite("super-admin");
    await page.evaluate((one) => (location.hash = `#link=${one}`), secret);
    await expect(fields).toHaveCount(3);
    await fits();
    await fields.nth(1).fill(`phone.${language}`);
    await fields.nth(2).fill(PASSWORD);
    await page.keyboard.press("Enter");
    const parts = page.locator(".parts a");
    await expect(parts).toHaveCount(8);
    // The language came along.
    await expect(page.locator("html")).toHaveAttribute("lang", language);
    await expect(page.locator(".numbers li")).toHaveCount(3);
    await fits();
    for (const which of [1, 2, 3, 4, 5, 6, 7]) {
      await parts.nth(which).click();
      await expect(parts.nth(which)).toHaveAttribute("aria-current", "page");
      await expect(title(page)).toHaveText((await parts.nth(which).textContent())!);
      await fits();
    }
    expect(errors).toEqual([]);
  });

test("the town works without the server, and leads to the account", async ({ page }) => {
  test.setTimeout(90_000);
  const asked: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("/api/")) asked.push(request.url());
  });
  await page.route("**/api/**", (route) => route.abort());
  await page.goto("/town/?lang=en");
  await uncovered(page);
  await expect(page.locator(".top")).toBeVisible();
  // Only for the models that people gave.
  expect(asked.map((url) => new URL(url).pathname)).toEqual(["/api/models"]);
  await page.getByRole("link", { name: "Account", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("The town works without them");
  await page.unroute("**/api/**");
  await connect(page);
  await button(page, "Try again").click();
  await expect(button(page, "Sign in")).toBeVisible();
  // The town is not loaded beside it.
  const files = await page.evaluate(() =>
    performance.getEntriesByType("resource").map(({ name }) => name),
  );
  expect(files.filter((name) => /World|worker|terrain/.test(name))).toEqual([]);
  await page.getByRole("navigation").getByRole("link", { name: "The town in 3D" }).click();
  await expect(page.locator("#cover")).toBeAttached();
});
