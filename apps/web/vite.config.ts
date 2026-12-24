import { loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

const repoRoot = fromConfigUrl("../..");

export default defineConfig(({ mode }) => {
  const hostSource = loadEnv(mode, repoRoot, "SENSCOPE_").SENSCOPE_HOST_SOURCE ?? "development-unbound";
  if (hostSource !== "development-unbound" && !/^[0-9a-f]{40}$/.test(hostSource)) throw new Error("Invalid SENSCOPE_HOST_SOURCE");
  return {
  define: { __SENSCOPE_HOST_SOURCE__: JSON.stringify(hostSource), ...(mode === "test" ? {} : {__SENSCOPE_PLAYER_BUILD__: "true"}) },
  build: {
    assetsInlineLimit: 0,
    rollupOptions: {
      output: {
        // These modules re-export from each other. Keep the cycle within one
        // chunk when the Glyph workspace and receipt recovery load separately.
        manualChunks(id) {
          if (/\/glyph-protocol\/src\/complete-package\.ts$/.test(id)) return "glyph-management";
          return undefined;
        }
      }
    }
  },
  worker: { format: "es" },
  plugins: [react()],
  resolve: {
    alias: {
      "@senscope/glyph-protocol/correspondence": fromConfigUrl("../../packages/glyph-protocol/src/correspondence.ts"),
      "@senscope/glyph-protocol/backends": fromConfigUrl("../../packages/glyph-protocol/src/backends.ts"),
      "@senscope/glyph-protocol/complete-package": fromConfigUrl("../../packages/glyph-protocol/src/complete-package.ts"),
      "@senscope/glyph-protocol/package-body": fromConfigUrl("../../packages/glyph-protocol/src/package-body.ts"),
      "@senscope/glyph-protocol": fromConfigUrl("../../packages/glyph-protocol/src/index.ts"),
      "@senscope/glyph-device": fromConfigUrl("../../packages/glyph-device/src/index.ts"),
      "@senscope/modifier-assets": fromConfigUrl("../../packages/modifier-assets/src/index.ts"),
      "@senscope/glyph-native": fromConfigUrl("../../packages/glyph-native/src/index.ts"),
      "@senscope/glyph-project": fromConfigUrl("../../packages/glyph-project/src/index.ts"),
      "@senscope/controller-targets": fromConfigUrl(
        "../../packages/controller-targets/src/index.ts"
      ),
      "@senscope/dataset": fromConfigUrl("../../packages/dataset/src/index.ts"),
      "@senscope/domain": fromConfigUrl("../../packages/domain/src/index.ts"),
      "@senscope/export-adapters": fromConfigUrl(
        "../../packages/export-adapters/src/index.ts"
      ),
      "@senscope/realization-solvers": fromConfigUrl(
        "../../packages/realization-solvers/src/index.ts"
      ),
      "@senscope/solver": fromConfigUrl("../../packages/solver/src/index.ts"),
      "@senscope/target-generators": fromConfigUrl(
        "../../packages/target-generators/src/index.ts"
      )
    }
  },
  server: {
    fs: {
      allow: [repoRoot]
    }
  },
  test: {
    environment: "jsdom",
    globals: true,
    maxWorkers: 2,
    include: ["src/**/*.test.ts", "src/**/*.test.tsx"],
    setupFiles: ["src/test/setup.ts"]
  }
  };
});

function fromConfigUrl(relativePath: string): string {
  return decodeURIComponent(new URL(relativePath, import.meta.url).pathname);
}
