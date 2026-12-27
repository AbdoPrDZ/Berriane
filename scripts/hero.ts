// Takes the picture of the home page from the town itself, after it has changed:
//   npm run build && node scripts/hero.ts

import sharp from "sharp";
import { launch, serve } from "./lib/browser.ts";
import { CREDITS, publish } from "./lib/files.ts";

const VIEW = "?bare&light=golden#orbit=66,-138,32,12,215";
const server = await serve(4312);
const browser = await launch();
try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  page.setDefaultTimeout(180_000);
  await page.addInitScript(() =>
    localStorage.setItem("berriane", JSON.stringify({ flown: true, level: "high" })),
  );
  await page.goto(`${server.url}town/${VIEW}`);
  await page.locator("#cover").waitFor({ state: "hidden" });
  await page.waitForFunction(() => document.documentElement.dataset.quiet === "yes");
  await page.waitForTimeout(3000);
  const picture = await page.screenshot();
  publish("hero.webp", await sharp(picture).resize(1600, 900).webp({ quality: 80 }).toBuffer(), {
    title: "The town, for the home page",
    credits: [CREDITS.project],
    from: [],
  });
} finally {
  await browser.close();
  await server.close();
}
