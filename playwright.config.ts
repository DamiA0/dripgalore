import { defineConfig, devices } from "@playwright/test";

const PORT = 5180;
const isCI = Boolean(process.env.CI);

// End-to-end tests: a real browser clicks through the site running on the local dev server.
// Locally this uses Microsoft Edge (already on Windows, so no browser download).
// In GitHub Actions it uses Playwright's own Chromium.
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 1 : 0,
  // A few browsers at a time: with one per CPU core, a freshly started dev server is swamped and
  // the first pages time out while still "Loading" (it is also faster overall)
  workers: isCI ? undefined : 3,
  reporter: isCI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "retain-on-failure",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], channel: isCI ? undefined : "msedge" } },
    { name: "mobile", use: { ...devices["Pixel 7"], channel: isCI ? undefined : "msedge" } },
  ],
  webServer: {
    command: `npm run dev -- --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}/api/health`,
    env: { DG_E2E: "1" },
    reuseExistingServer: !isCI,
    timeout: 120_000,
  },
});
