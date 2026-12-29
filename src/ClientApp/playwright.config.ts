import { defineConfig, devices } from "@playwright/test";

const inCi = process.env.CI !== undefined;
const oneWorkerForTheAppsOneDatabase = 1;
const noAnimationsToWaitFor = { reducedMotion: "reduce" } as const;
const phoneOnly = [
  "**/wayBack.spec.ts",
  "**/longPress.spec.ts",
  "**/slowConnection.spec.ts",
  "**/requestBudget.spec.ts",
];
const twoOwnersAtOnce = ["**/cabinetInvitations.spec.ts", "**/cabinetMembers.spec.ts"];

export default defineConfig({
  testDir: "./e2e",
  forbidOnly: inCi,
  retries: 0,
  workers: oneWorkerForTheAppsOneDatabase,
  reporter: inCi ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:8080",
    trace: "retain-on-failure",
    // Chromium's fake camera stands in for the phone's back camera, already allowed.
    permissions: ["camera"],
    contextOptions: noAnimationsToWaitFor,
    launchOptions: { args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] },
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] }, testIgnore: phoneOnly },
    { name: "mobile", use: { ...devices["Pixel 7"] }, testIgnore: twoOwnersAtOnce },
  ],
});
