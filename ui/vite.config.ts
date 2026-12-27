import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import tailwind from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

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

/** Both pages begin with the same sign, from splash.html. It stands in the page itself, so it is there at once. */
const splash = (): Plugin => ({
  name: "splash",
  transformIndexHtml: {
    order: "pre",
    handler: (html) =>
      html.replace("<!-- splash -->", () =>
        readFileSync(join(import.meta.dirname, "splash.html"), "utf8").replace(
          /^<!--[\s\S]*?-->\s*/,
          "",
        ),
      ),
  },
});

/** The town, and the site beside it. All pages of the site have the first one: src/site/router.tsx shows what the address asks for. */
const PAGES = ["index.html", "town/index.html"].map((page) => join(import.meta.dirname, page));

export default defineConfig(({ command, isPreview }) => ({
  // While somebody works on the page, the files change all the time, and nothing is kept.
  define: {
    // Collected pictures, for the pages of src/dev/.
    __DOWNLOADS__: JSON.stringify(
      `/@fs/${join(import.meta.dirname, "../assets/download").replaceAll("\\", "/")}`,
    ),
    __VERSIONS__: command === "build" && !isPreview ? versions() : {},
  },
  plugins: [react(), tailwind(), splash()],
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
    // The texts and the database of landmarks lie beside this folder.
    fs: { allow: [".."] },
    watch: { ignored: ["**/assets/download/**"] },
    // The accounts: npm run server
    proxy: { "/api": "http://127.0.0.1:8787" },
  },
  build: {
    outDir: "../dist",
    emptyOutDir: true,
    rolldownOptions: { input: PAGES },
    // "assets" is taken by the files of public/assets/.
    assetsDir: "app",
    // A picture inside a program could not be seen by check:sources.
    assetsInlineLimit: 0,
    // Three.js alone has more than the usual 500 kB. It loads behind the loading picture.
    chunkSizeWarningLimit: 1500,
  },
}));
