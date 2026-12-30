// The model of an ordinary house, from the dashboard into the town and out again, with the real server and an empty database.
// Needs `npm run db`.

import type { AddressInfo } from "node:net";
import { expect, type Browser, type Page } from "@playwright/test";
import { spotOfHouse } from "../../ui/src/data/spot.ts";
import { start, type Town } from "../server/support.ts";
import { block } from "../support/glb.ts";
import { ground, houses, town as built } from "../support/town.ts";
import { barriers, test, uncovered } from "./support.ts";

let server: Town;
let port: number;
test.beforeAll(async ({ baseURL }) => {
  server = await start(baseURL);
  await server.app.listen({ port: 0, host: "127.0.0.1" });
  port = (server.app.server.address() as AddressInfo).port;
});
test.afterAll(() => server.end());

/** A house of the old town that touches none whose shape is known already. */
const house = houses.find(
  ({ beside, sure }, i) =>
    sure && !built.given.has(i) && beside.every((one) => !built.given.has(one)),
)!;
const { at } = spotOfHouse(house, ground);
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const mark = (page: Page) => page.locator(".given-pin", { hasText: "Yamina" });
const given = (page: Page) => page.locator("html");

/** A page of a visitor, with or without an account. It finds the server like one behind the web server. */
async function visitor(browser: Browser, baseURL: string, session?: string) {
  const context = await browser.newContext({ baseURL });
  await context.addInitScript(() => {
    localStorage.setItem("berriane", JSON.stringify({ flown: true, language: "en" }));
    sessionStorage.setItem("berriane-seen", "yes");
  });
  if (session) await context.addCookies([{ name: "berriane", value: session, url: baseURL }]);
  await context.route("**/api/**", async (route) => {
    const to = new URL(route.request().url());
    to.port = String(port);
    await route.fulfill({ response: await route.fetch({ url: to.href }) });
  });
  return context.newPage();
}

test("an auditor looks at a model in the town, publishes it, and takes it out", async ({
  browser,
  baseURL,
}, info) => {
  test.setTimeout(300_000);
  const slow = { timeout: 90_000 };
  const { body: file } = await server.call("POST", "/files/model", { body: block([6, 9, 6]) });
  const { secret } = file as unknown as { secret: string };
  const { status } = await server.call("POST", "/contributions", {
    body: {
      kind: "model",
      landmark: null,
      at,
      buildings: [],
      words: "",
      taken: "",
      credit: "Yamina",
      agreed: true,
      website: "",
      files: [secret],
    },
  });
  expect(status).toBe(201);

  const auditor = await visitor(browser, baseURL!, (await server.join("looks", "auditor")).session);
  await auditor.goto("/dashboard/?lang=en#review");
  const [preview] = await Promise.all([
    auditor.waitForEvent("popup"),
    auditor.getByRole("link", { name: "Look at it in the town, and publish" }).click(),
  ]);
  await uncovered(preview);
  await expect(preview.locator(".preview")).toContainText("Only you see this", slow);
  await expect(given(preview)).toHaveAttribute("data-given", "1");
  await expect(mark(preview)).toContainText("Contributed model, not verified");
  await expect(mark(preview)).toBeVisible();
  expect(await barriers(preview)).toEqual([]);
  await preview.screenshot({ path: info.outputPath("preview.png") });

  const place = `/town/?lang=en#orbit=${at.join()},20,35,45`;
  const anybody = await visitor(browser, baseURL!);
  await anybody.goto(place);
  await uncovered(anybody);
  await expect(given(anybody)).toHaveAttribute("data-quiet", "yes", slow);
  await expect(mark(anybody)).toHaveCount(0);
  await anybody.screenshot({ path: info.outputPath("before.png") });

  await button(preview, "Publish in the town").click();
  await expect(preview.locator(".preview")).toContainText("Everybody sees this model");
  await anybody.reload();
  await uncovered(anybody);
  await expect(mark(anybody)).toBeVisible(slow);
  await expect(anybody.locator(".preview")).toHaveCount(0);

  await auditor.reload();
  await auditor.getByText("Built into the town", { exact: true }).first().click();
  await expect(auditor.getByText("Everybody sees this model in the town")).toBeVisible();
  await button(auditor, "Take it out of the town").click();
  await button(auditor, "Yes, take it out").click();
  await expect(auditor.getByText("The model is out of the town.")).toBeVisible();
  await anybody.reload();
  await uncovered(anybody);
  await expect(given(anybody)).toHaveAttribute("data-quiet", "yes", slow);
  await expect(mark(anybody)).toHaveCount(0);
});

test("somebody without the right sees why there is no preview, and the town as always", async ({
  browser,
  baseURL,
}) => {
  test.setTimeout(120_000);
  const page = await visitor(browser, baseURL!);
  await page.goto("/town/?lang=en&preview=00000000-0000-4000-8000-000000000000");
  await uncovered(page);
  await expect(page.locator(".preview")).toContainText("You may not look at this");
  await expect(button(page, "Publish in the town")).toHaveCount(0);
});
