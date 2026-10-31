import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",

    // Only run integration tests.
    include: ["src/**/*.integration.test.ts"],

    // Avoid concurrent writes to the test database.
    fileParallelism: false,

    clearMocks: true,
    restoreMocks: true,

    testTimeout: 15000,
    hookTimeout: 15000,
  },
});