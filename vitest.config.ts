import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    name: "node",
    environment: "node",
    include: ["test/**/*.test.ts"],
    exclude: ["test/**/*.edge.test.ts"],
    setupFiles: ["test/setup.ts"],
    testTimeout: 15_000,
    clearMocks: true,
    restoreMocks: true,
  },
});
