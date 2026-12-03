import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    name: "edge",
    environment: "edge-runtime",
    include: ["test/**/*.edge.test.ts"],
    testTimeout: 15_000,
  },
});
