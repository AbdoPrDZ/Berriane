// A real browser for the measurements and the tests. The flags come from Pr's Land.

import type { Socket } from "node:net";
import { join } from "node:path";
import { chromium, type Page } from "@playwright/test";
import { preview } from "vite";

const root = join(import.meta.dirname, "../..");

/** Draws on the graphics card where a browser without a window can reach it, and otherwise on the processor. */
export const DRAWING = [
  ...(process.platform === "win32" ? ["--use-angle=d3d11"] : []),
  "--ignore-gpu-blocklist",
  "--enable-gpu",
  "--enable-unsafe-swiftshader",
  "--mute-audio",
];

export const launch = (...more: string[]) => chromium.launch({ args: [...DRAWING, ...more] });

/** Serves the finished build. */
export async function serve(port: number) {
  const server = await preview({
    root: join(root, "ui"),
    logLevel: "warn",
    preview: { port, strictPort: true },
  });
  // Counted here and not in the page, which knows nothing of what its background workers fetch.
  const lines = new Set<Socket>();
  server.httpServer.on("connection", (line: Socket) => lines.add(line));
  return {
    url: `http://localhost:${port}/`,
    /** Megabytes sent so far. */
    sent: () => [...lines].reduce((sum, { bytesWritten }) => sum + bytesWritten, 0) / 1024 / 1024,
    close: () => server.close(),
  };
}

export const cardOf = (page: Page) =>
  page.evaluate(() => {
    const gl = document.createElement("canvas").getContext("webgl2")!;
    const about = gl.getExtension("WEBGL_debug_renderer_info");
    return String(gl.getParameter(about ? about.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  });
