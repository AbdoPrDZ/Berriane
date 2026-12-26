import { defineConfig } from "vitest/config";

// These tests need the database: npm run db
export default defineConfig({
  test: {
    testTimeout: 30_000,
    hookTimeout: 30_000,
    environment: "node",
    include: ["tests/server/**/*.test.ts"],
  },
});
