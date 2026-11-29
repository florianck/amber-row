import { defineConfig, devices } from "@playwright/test";

const inCi = process.env.CI !== undefined;

export default defineConfig({
  testDir: "./e2e",
  forbidOnly: inCi,
  retries: 0,
  // Every test shares the app's one database, and some reset it.
  workers: 1,
  reporter: inCi ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:8080",
    trace: "retain-on-failure",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
  ],
});
