import { defineConfig, devices } from "@playwright/test";

/**
 * E2E runs against the production build (prerendered) served by the Firebase Hosting emulator.
 * No Firebase backend is configured for these specs, which makes them a good
 * check of graceful degradation (no phone/WhatsApp UI, friendly backend errors).
 */
export default defineConfig({
  testDir: "./e2e",
  timeout: 45_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"]],
  use: { baseURL: "http://127.0.0.1:5000", trace: "retain-on-failure" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    // The Hosting emulator applies firebase.json: rewrites, clean URLs and security headers (incl. CSP).
    command: "npx firebase emulators:start --only hosting --project demo-cab-booking",
    cwd: "..",
    url: "http://127.0.0.1:5000",
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
