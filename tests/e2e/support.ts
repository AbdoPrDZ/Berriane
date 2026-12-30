import { createRequire } from "node:module";
import { expect, test as base, type Page } from "@playwright/test";

/** A visitor who has seen the opening flight before. Tests of the flight itself use the plain `test` of Playwright. */
export const test = base.extend({
  page: async ({ page }, use) => {
    await page.addInitScript(() => {
      const kept = JSON.parse(localStorage.getItem("berriane") ?? "{}") as object;
      localStorage.setItem("berriane", JSON.stringify({ ...kept, flown: true }));
      // The sign at the beginning was seen, too.
      sessionStorage.setItem("berriane-seen", "yes");
    });
    await use(page);
  },
});

/** Waits until the page takes its loading picture away. */
export const uncovered = (page: Page) =>
  expect(page.locator("#cover")).toBeHidden({ timeout: 25_000 });

/** These tests have no server behind the page. The town asks it for published models, and goes on without an answer. */
const isExpected = (url: string) => new URL(url, "http://town").pathname === "/api/models";

/** Everything the page complains about, from now on. */
export function complaints(page: Page): string[] {
  const all: string[] = [];
  page.on("pageerror", (error) => all.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error" && !isExpected(message.location().url)) all.push(message.text());
  });
  page.on("requestfailed", (request) => {
    if (!isExpected(request.url())) all.push(`failed: ${request.url()}`);
  });
  page.on("response", (answer) => {
    if (answer.status() >= 400 && !isExpected(answer.url()))
      all.push(`${answer.status()}: ${answer.url()}`);
  });
  return all;
}

const AXE = createRequire(import.meta.url).resolve("axe-core/axe.min.js");
interface Axe {
  run: (options: object) => Promise<{ violations: { id: string; nodes: { html: string }[] }[] }>;
}
/** What an automatic check for people with disabilities finds. */
export async function barriers(page: Page) {
  if (!(await page.evaluate(() => "axe" in window))) await page.addScriptTag({ path: AXE });
  return page.evaluate(async () => {
    // A change of page or colour may only begin with the next picture.
    await new Promise((go) => setTimeout(go, 120));
    // What is still coming is half transparent, and nobody reads it yet.
    await Promise.all(
      document
        .getAnimations()
        .filter(({ effect }) => Number.isFinite(effect?.getComputedTiming().endTime))
        .map(({ finished }) => Promise.race([finished, new Promise((go) => setTimeout(go, 2500))])),
    ).catch(() => {});
    const { axe } = window as unknown as { axe: Axe };
    const { violations } = await axe.run({
      runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "best-practice"],
    });
    return violations.map(({ id, nodes }) => `${id}: ${nodes[0]!.html.slice(0, 160)}`);
  });
}
