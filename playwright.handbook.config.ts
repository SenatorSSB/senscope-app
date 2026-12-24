import { defineConfig } from "@playwright/test";

// Image generation is deliberate. Regular test runs never rewrite the book.
const port = 5189;
process.env.SENSCOPE_TEST_ORIGIN = "http://127.0.0.1:" + port;
export default defineConfig({
  testDir: "./apps/web/e2e",
  testMatch: "handbook.capture.ts",
  outputDir: "./node_modules/.cache/handbook-capture",
  workers: 1,
  reporter: "line",
  timeout: 90000,
  use: {
    baseURL: process.env.SENSCOPE_TEST_ORIGIN,
    viewport: { width: 1380, height: 1160 },
    actionTimeout: 5500,
    reducedMotion: "reduce",
  },
  webServer: {
    command: "npm run dev -w @senscope/web -- --port " + port + " --strictPort",
    url: "http://127.0.0.1:" + port,
    reuseExistingServer: false,
  },
});
