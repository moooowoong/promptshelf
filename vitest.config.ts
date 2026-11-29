import { resolve } from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@promptshelf/core": resolve(import.meta.dirname, "packages/core/src/index.ts"),
      "@promptshelf/cloud-contract": resolve(
        import.meta.dirname,
        "packages/cloud-contract/src/index.ts",
      ),
    },
  },
  test: {
    include: ["packages/*/tests/**/*.test.ts", "tests/**/*.test.ts"],
  },
});
