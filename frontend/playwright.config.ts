import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "e2e",
  workers: 1,
  timeout: 90000,
  expect: { timeout: 20000 },
  use: {
    actionTimeout: 12000,
    baseURL: "http://127.0.0.1:8080",
    launchOptions: { executablePath: process.env.CHROMIUM_PATH || undefined },
    viewport: { width: 1440, height: 910 },
  },
});
