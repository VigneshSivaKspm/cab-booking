import { defineConfig, devices } from "@playwright/test";

/**
 * Full-stack browser tests: real UI → real Cloud Functions → emulated Firestore/Auth/Storage.
 * Run through `npm run test:fullstack` (repo root), which starts the emulators.
 */
export default defineConfig({
  testDir: "./e2e-fullstack",
  globalSetup: "./e2e-fullstack/global-setup.ts",
  timeout: 420_000, // the Functions emulator cold-boots one worker per function
  expect: { timeout: 60_000 },
  workers: 1,
  reporter: [["list"]],
  use: { baseURL: "http://localhost:5173", trace: "retain-on-failure", actionTimeout: 30_000, ...devices["Desktop Chrome"] },
  webServer: {
    command: "npx vite --port 5173 --strictPort",
    url: "http://localhost:5173",
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
