import { createRequire } from "node:module";
import { expect, test as base, type Page } from "@playwright/test";

/** A visitor who has seen the opening flight before. Tests of the flight itself use the plain `test` of Playwright. */
export const test = base.extend({
  page: async ({ page }, use) => {
    await page.addInitScript(() => {
      const kept = JSON.parse(localStorage.getItem("berriane") ?? "{}") as object;
      localStorage.setItem("berriane", JSON.stringify({ ...kept, flown: true }));
    });
    await use(page);
  },
});

/** Waits until the page takes its loading picture away. */
export const uncovered = (page: Page) =>
  expect(page.locator("#cover")).toBeHidden({ timeout: 25_000 });

/** Everything the page complains about, from now on. */
export function complaints(page: Page): string[] {
  const all: string[] = [];
  page.on("pageerror", (error) => all.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") all.push(message.text());
  });
  page.on("requestfailed", (request) => all.push(`failed: ${request.url()}`));
  page.on("response", (answer) => {
    if (answer.status() >= 400) all.push(`${answer.status()}: ${answer.url()}`);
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
    const { axe } = window as unknown as { axe: Axe };
    const { violations } = await axe.run({
      runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "best-practice"],
    });
    return violations.map(({ id, nodes }) => `${id}: ${nodes[0]!.html.slice(0, 160)}`);
  });
}
