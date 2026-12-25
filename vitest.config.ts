import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // The whole town takes a few seconds, and longer while the computer does something else.
    testTimeout: 30_000,
    hookTimeout: 30_000,
    environment: "node",
    include: ["tests/unit/**/*.test.ts"],
  },
});
