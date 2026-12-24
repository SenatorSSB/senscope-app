import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

export default defineConfig({
  resolve: {
    alias: {
      "@senscope/glyph-protocol/correspondence": fileURLToPath(new URL("./packages/glyph-protocol/src/correspondence.ts", import.meta.url)),
      "@senscope/glyph-protocol/backends": fileURLToPath(new URL("./packages/glyph-protocol/src/backends.ts", import.meta.url)),
      "@senscope/glyph-protocol/complete-package": fileURLToPath(new URL("./packages/glyph-protocol/src/complete-package.ts", import.meta.url)),
      "@senscope/glyph-protocol/package-body": fileURLToPath(new URL("./packages/glyph-protocol/src/package-body.ts", import.meta.url)),
      "@senscope/glyph-protocol": fileURLToPath(new URL("./packages/glyph-protocol/src/index.ts", import.meta.url)),
      "@senscope/glyph-device": fileURLToPath(new URL("./packages/glyph-device/src/index.ts", import.meta.url)),
      "@senscope/domain": fileURLToPath(
        new URL("./packages/domain/src/index.ts", import.meta.url)
      )
    }
  }
});
