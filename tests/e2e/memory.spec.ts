import { expect, type Page } from "@playwright/test";
import { complaints, test, uncovered } from "./support.ts";

/** Counts what the graphics card keeps for the page. */
const countDrawingThings = () => {
  const counts: Record<string, number> = {};
  const own = WebGL2RenderingContext.prototype as unknown as Record<
    string,
    (this: unknown, ...all: unknown[]) => unknown
  >;
  const kinds = ["Texture", "Buffer", "Framebuffer", "Renderbuffer", "VertexArray", "Program"];
  for (const kind of kinds) {
    counts[kind] = 0;
    const [create, remove] = [own[`create${kind}`]!, own[`delete${kind}`]!];
    own[`create${kind}`] = function (...all) {
      counts[kind]! += 1;
      return create.apply(this, all);
    };
    own[`delete${kind}`] = function (...all) {
      if (all[0]) counts[kind]! -= 1;
      return remove.apply(this, all);
    };
  }
  (window as unknown as { counts: typeof counts }).counts = counts;
};
const counted = (page: Page) =>
  page.evaluate(() => ({ ...(window as unknown as { counts: Record<string, number> }).counts }));

const LIGHTS = ["Golden hour", "Midday", "Sunset", "Blue hour"];
const NAMES = ["golden", "midday", "sunset", "blue"];

test("changing the light and the quality leaves nothing behind", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "Only Chromium tells how much memory a page uses");
  test.setTimeout(240_000);
  await page.addInitScript(countDrawingThings);
  const errors = complaints(page);
  await page.goto("/town/#orbit=-20,48,-20,17,17");
  await uncovered(page);
  await page.getByRole("button", { name: "Settings" }).click();
  const panel = page.getByRole("region", { name: "Settings" });
  const change = async (round: number) => {
    const at = round % LIGHTS.length;
    const isHigh = (round + Math.floor(round / LIGHTS.length)) % 2;
    await panel.getByRole("radio", { name: isHigh ? "High" : "Simple", exact: true }).check();
    await panel.getByRole("radio", { name: LIGHTS[at]!, exact: true }).check();
    await expect(page.locator(`html[data-light=${NAMES[at]}][data-quiet=yes]`)).toBeAttached({
      timeout: 60_000,
    });
    // The fine picture that follows once nothing moves any more.
    await page.waitForTimeout(500);
  };
  const heap = await page.context().newCDPSession(page);
  const kept = async () => {
    await heap.send("HeapProfiler.collectGarbage");
    const { usedSize, ...more } = await heap.send("Runtime.getHeapUsage");
    const { backingStorageSize = 0 } = more as { backingStorageSize?: number };
    return (usedSize + backingStorageSize) / 1024 / 1024;
  };
  // Once with everything: what is kept on purpose is there after that.
  for (let round = 0; round < 5; round++) await change(round);
  const before = { things: await counted(page), heap: await kept() };
  for (let round = 5; round < 15; round++) await change(round);
  const after = { things: await counted(page), heap: await kept() };
  console.log(JSON.stringify({ before, after }));
  expect(before.things.Texture).toBeGreaterThan(5);
  expect(after.things).toEqual(before.things);
  expect(after.heap - before.heap).toBeLessThan(10);
  expect(errors).toEqual([]);
});
