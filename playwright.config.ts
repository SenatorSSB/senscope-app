import { defineConfig, devices } from "@playwright/test";

const testPort = process.env.SENSCOPE_TEST_PORT ?? "4173";
if (!/^[0-9]+$/.test(testPort) || Number(testPort) < 1 || Number(testPort) > 65535) throw new Error("Invalid Playwright test port");
const testWorkers = process.env.SENSCOPE_TEST_WORKERS;
if (testWorkers !== undefined && (!/^[1-9][0-9]*$/.test(testWorkers) || !Number.isSafeInteger(Number(testWorkers)))) {
  throw new Error("Invalid Playwright worker count");
}
const testOrigin = `http://127.0.0.1:${testPort}`;
process.env.SENSCOPE_TEST_ORIGIN = testOrigin;

export default defineConfig({
  testDir: "./apps/web/e2e",
  fullyParallel: false,
  ...(testWorkers === undefined ? {} : { workers: Number(testWorkers) }),
  timeout: 120_000,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  reporter: "line",
  use: {
    baseURL: testOrigin,
    trace: "retain-on-failure"
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] }
    }
  ],
  webServer: {
    command: `npm run preview -w @senscope/web -- --host 127.0.0.1 --port ${testPort} --strictPort`,
    url: testOrigin,
    timeout: 120_000,
    reuseExistingServer: false
  }
});
