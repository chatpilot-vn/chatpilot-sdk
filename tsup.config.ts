import { defineConfig } from "tsup";

export default defineConfig({
  entry: {
    index: "src/index.ts",
    "webhooks/index": "src/webhooks/index.ts",
  },
  format: ["esm", "cjs"],
  // Declarations come from `tsc -p tsconfig.build.json`. tsup's dts
  // bundler emits a hashed shared chunk, and it sets `baseUrl`, which
  // TypeScript 6 rejects.
  dts: false,
  sourcemap: true,
  clean: true,
  splitting: false,
  treeshake: true,
  target: "es2022",
  outDir: "dist",
  cjsInterop: true,
  shims: false,
});
