import { defineConfig, devices } from "@playwright/test";
const site = process.env.TRIPPILOT_E2E_URL ?? "http://127.0.0.1:3111";
const executablePath = process.env.TRIPPILOT_BROWSER;
export default defineConfig({
  testDir: "./tests",
  testMatch: "*.spec.ts",
  workers: 1,
  timeout: 60000,
  use: { baseURL: site, trace: "retain-on-failure" },
  projects: [
    {
      name: "desktop",
      use: { ...devices["Desktop Chrome"], launchOptions: { executablePath } },
    },
    {
      name: "mobile",
      use: { ...devices["Pixel 7"], launchOptions: { executablePath } },
    },
  ],
});
