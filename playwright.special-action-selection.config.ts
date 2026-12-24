import { chromium, defineConfig } from "@playwright/test";
import base from "./playwright.config";

export default defineConfig({
  ...base,
  testMatch: "special-action-selection.spec.ts",
  workers: 1,
  retries: 0,
  repeatEach: 1,
  forbidOnly: true,
  reporter: [["line"], ["json"]],
  use: {
    ...base.use,
    headless: true,
    launchOptions: { executablePath: chromium.executablePath() }
  }
});
