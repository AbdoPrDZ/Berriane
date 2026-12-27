import { defineConfig, globalIgnores } from "eslint/config";
import reactHooks from "eslint-plugin-react-hooks";
import tseslint from "typescript-eslint";

const CORE =
  "ui/src/core runs without React, Three.js and a browser, so the scripts and the tests can use it. Move this to another folder.";

/** Node runs the scripts, and what they import from src/, without a compiler. */
const withEnding = {
  regex: "^\\.\\.?/(?!.*\\.(ts|tsx|css|json|svg)$)",
  message: "Write the ending of the file, such as ./place.ts.",
};
const onlyScripts = {
  regex:
    "^(node:|(fastify|postgres|jose|sharp|clipper2-ts|vite|vitest|@playwright/test|axe-core)(/|$))",
  message: "This belongs to server/, scripts/ and tests/. It does not run in the browser.",
};
const imports = (...patterns) => ({
  "@typescript-eslint/no-restricted-imports": ["error", { patterns }],
});

export default defineConfig([
  globalIgnores([
    ".agents/**",
    "assets/**",
    "coverage/**",
    "dist/**",
    "playwright-report/**",
    "ui/public/**",
    "test-results/**",
  ]),
  {
    files: ["**/*.{ts,tsx}"],
    extends: [tseslint.configs.recommendedTypeChecked],
    languageOptions: { parserOptions: { projectService: true } },
    rules: imports(withEnding),
  },
  {
    files: ["ui/src/**/*.{ts,tsx}"],
    extends: [reactHooks.configs.flat.recommended],
    rules: imports(withEnding, onlyScripts),
  },
  {
    // Cameras, materials and shapes are changed directly for each picture. React only puts them in place.
    files: ["ui/src/{world,camera,lighting}/**/*.{ts,tsx}"],
    rules: { "react-hooks/immutability": "off" },
  },
  {
    files: ["ui/src/core/**/*.{ts,tsx}"],
    rules: {
      ...imports(
        withEnding,
        onlyScripts,
        {
          regex: "^(react|react-dom|three|@types/three|@react-three|zustand)(/|$)",
          message: CORE,
        },
        // These folders import React or Three.js, so importing them would bring both in.
        {
          regex: "^\\.\\.?/(.*/)?(world|lighting|camera|ui|dev|App\\.tsx|main\\.tsx)(/|$)",
          message: CORE,
        },
      ),
      "no-restricted-syntax": [
        "error",
        {
          selector: "ImportExpression",
          message: "Use a normal import in ui/src/core, so the import rule can check it.",
        },
      ],
    },
  },
]);
