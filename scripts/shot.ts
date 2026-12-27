// Takes pictures of pages of the development server, to look at the work:
//   node scripts/shot.ts out-folder [width height] name=page name=page ...
// A page is written without its first slash: map=dev/map, golden=golden#orbit=0,0,20,30,600
// With --high the pictures have the quality level "high".

import { existsSync } from "node:fs";
import { join } from "node:path";
import { createServer } from "vite";
import { launch } from "./lib/browser.ts";

const words = process.argv.slice(2).filter((word) => word !== "--high");
const level = process.argv.includes("--high") ? "high" : "base";
const pages = words.filter((word) => /^[\w-]+=/.test(word));
const [folder = ".", width = "1280", height = "800"] = words.filter(
  (word) => !pages.includes(word),
);
// A misspelt folder would otherwise be made somewhere on the disk.
if (!existsSync(folder)) throw new Error(`There is no folder ${folder}`);
// A development server that is already there (`npm run dev`) saves the start.
const isThere = (port: number) =>
  fetch(`http://localhost:${port}/src/main.tsx`).then(
    async (answer) => answer.ok && (await answer.text()).includes("App"),
    () => false,
  );
const running = await isThere(5173);
const port = running ? 5173 : 4320;
const server = running
  ? undefined
  : await createServer({
      root: join(import.meta.dirname, "../ui"),
      logLevel: "error",
      server: { port, strictPort: true, hmr: false },
    });
await server?.listen();
const browser = await launch();
const take = async (one: string) => {
  const page = await browser.newPage({
    viewport: { width: Number(width), height: Number(height) },
  });
  // Without the opening flight.
  await page.addInitScript(
    (kept) => localStorage.setItem("berriane", kept),
    JSON.stringify({ flown: true, level }),
  );
  const name = one.slice(0, one.indexOf("="));
  page.on("console", (message) => {
    if (message.type() === "error") console.log(`${name}:`, message.text().slice(0, 700));
  });
  page.on("pageerror", (error) => console.log(`${name}:`, error.message.slice(0, 600)));
  const [path = "", hash = ""] = one.slice(name.length + 1).split("#");
  // "?bare" alone means the town.
  const where = /^(\?|$)/.test(path) ? `town/${path}` : path;
  const preset = /^(golden|midday|sunset|blue)$/.test(path) ? path : undefined;
  await page.goto(`http://localhost:${port}/${preset ? `town/?light=${preset}` : where}#${hash}`);
  // The model may be a page within the page.
  const model = /^dev\/(compare|landmark)/.test(path)
    ? await (await page.waitForSelector("iframe")).contentFrame()
    : page.mainFrame();
  await model!.locator("#cover").waitFor({ state: "hidden", timeout: 40_000 });
  await model!
    .waitForFunction(() => document.documentElement.dataset.quiet !== "no", undefined, {
      timeout: 40_000,
    })
    .catch(() => console.log(`${name} does not come to rest`));
  await page.waitForTimeout(700);
  await page.screenshot({ path: join(folder, `${name}.png`) });
  await page.close();
};
try {
  // Three at once: more would only wait for the graphics card.
  const left = [...pages];
  await Promise.all(
    Array.from({ length: 3 }, async () => {
      for (let one = left.shift(); one; one = left.shift()) await take(one);
    }),
  );
} finally {
  await browser.close();
  await server?.close();
}
process.exit(0);
