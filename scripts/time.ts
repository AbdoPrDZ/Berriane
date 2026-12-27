// Tries changes of the drawing programs against the clock of the graphics card, without a build:
//   node scripts/time.ts "#orbit=20,20,28,24,780" name~pattern~replacement ...
// Each change is made in the text of the fragment programs. Without changes it times the page as it is.

import { join } from "node:path";
import { createServer } from "vite";
import { launch } from "./lib/browser.ts";
import { listen, stir, type Picture } from "./lib/listen.ts";

const [hash = "#orbit=20,20,28,24,780", ...changes] = process.argv.slice(2);
const parsed = changes.map((change) => {
  const [name = "", from, to = ""] = change.split("~");
  // A mistake in a pattern shows here, not as hundreds of errors in the page.
  if (from) new RegExp(from, "gs");
  return { name, from, to };
});
const server = await createServer({
  root: join(import.meta.dirname, "../ui"),
  logLevel: "error",
  server: { port: 4321, strictPort: true, hmr: false },
});
await server.listen();
const browser = await launch("--disable-frame-rate-limit", "--disable-gpu-vsync");
try {
  for (const change of [{ name: "as it is", from: undefined, to: "" }, ...parsed]) {
    const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
    let broken = "";
    page.on("console", (message) => {
      if (message.type() === "error") broken ||= message.text().slice(0, 500);
    });
    await page.addInitScript(listen);
    await page.addInitScript(({ name, from, to }) => {
      localStorage.setItem("berriane", JSON.stringify({ level: "base", preset: "golden" }));
      // eslint-disable-next-line @typescript-eslint/unbound-method -- it is called with its own `this` below
      const get = HTMLCanvasElement.prototype.getContext as (...all: unknown[]) => unknown;
      HTMLCanvasElement.prototype.getContext = function (
        this: HTMLCanvasElement,
        kind: string,
        more?: object,
      ) {
        return get.call(this, kind, name === "plain edges" ? { ...more, antialias: false } : more);
      } as typeof HTMLCanvasElement.prototype.getContext;
      if (!from) return;
      // eslint-disable-next-line @typescript-eslint/unbound-method -- it is called with its own `this` below
      const real = WebGL2RenderingContext.prototype.shaderSource;
      WebGL2RenderingContext.prototype.shaderSource = function (shader, text) {
        real.call(this, shader, text.replace(new RegExp(from, "gs"), to));
      };
    }, change);
    await page.goto(`http://localhost:4321/town/${hash}`);
    await page.locator("#cover").waitFor({ state: "hidden", timeout: 12_000 });
    await page.locator("html[data-quiet=yes]").waitFor({ state: "attached" });
    await page.evaluate(stir);
    await page.waitForTimeout(900);
    const times = await page.evaluate(async () => {
      const { pictures } = window as unknown as { pictures: Picture[] };
      pictures.length = 0;
      await new Promise((done) => setTimeout(done, 1500));
      return pictures.map(({ work }) => work);
    });
    const sharp = await page.evaluate(
      () => document.querySelector<HTMLCanvasElement>("canvas[data-engine]")!.width / innerWidth,
    );
    const usual = times.sort((a, b) => a - b)[Math.floor(times.length / 2)]!;
    console.log(
      `${change.name.padEnd(28)} ${usual.toFixed(2)} ms, ${times.length} pictures, sharpness ${sharp.toFixed(2)}`,
    );
    if (broken) console.log("  the page says:", broken);
    await page.close();
  }
} finally {
  await browser.close();
  await server.close();
}
process.exit(0);
