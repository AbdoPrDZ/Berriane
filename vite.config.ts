import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

/** A short mark for the content of every file of the town, so the browser can keep them until they change. */
function versions() {
  const folder = join(import.meta.dirname, "public/assets");
  const files = readdirSync(folder, { recursive: true, withFileTypes: true }).filter((one) =>
    one.isFile(),
  );
  return Object.fromEntries(
    files.map((one) => {
      const path = join(one.parentPath, one.name);
      const mark = createHash("sha256").update(readFileSync(path)).digest("hex").slice(0, 10);
      return [path.slice(folder.length + 1).replaceAll("\\", "/"), mark];
    }),
  );
}

/** The town, signing in, and the dashboard. Each loads only what it needs. */
const PAGES = ["index.html", "account/index.html", "dashboard/index.html"];

export default defineConfig(({ command, isPreview }) => ({
  // The build also works in a folder of a web server.
  base: "./",
  // While somebody works on the page, the files change all the time, and nothing is kept.
  define: { __VERSIONS__: command === "build" && !isPreview ? versions() : {} },
  plugins: [react()],
  // Otherwise Vite looks for programs in every web page under assets/download/.
  optimizeDeps: {
    entries: PAGES,
    // Known from the start, so nothing is bundled again while a page loads.
    include: [
      "react",
      "react-dom/client",
      "react/jsx-runtime",
      "react/jsx-dev-runtime",
      "three",
      "@react-three/fiber",
      "zustand",
    ],
  },
  server: {
    watch: { ignored: ["**/assets/download/**"] },
    // The accounts: npm run server
    proxy: { "/api": "http://127.0.0.1:8787" },
  },
  build: {
    rolldownOptions: { input: PAGES },
    // "assets" is taken by the files of public/assets/.
    assetsDir: "app",
    // A picture inside a program could not be seen by check:sources.
    assetsInlineLimit: 0,
    // Three.js alone has more than the usual 500 kB. It loads behind the loading picture.
    chunkSizeWarningLimit: 1500,
  },
}));
