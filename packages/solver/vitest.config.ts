import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

export default defineConfig({
  resolve: {
    alias: {
      "@senscope/dataset": fileURLToPath(
        new URL("../dataset/src/index.ts", import.meta.url)
      ),
      "@senscope/domain": fileURLToPath(
        new URL("../domain/src/index.ts", import.meta.url)
      )
    }
  },
  test: {
    include: ["src/**/*.test.ts"]
  }
});
