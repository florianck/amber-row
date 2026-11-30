import type { Page } from "@playwright/test";
import { currentVersion, expect, nextBuild, test } from "./deployment";

// The browser installs the new version, with its whole precache, before it reports it waiting; CI runners need more than the default 5 s.
const theNewVersionInstalls = 15_000;

function runningBuild(page: Page) {
  return page.locator('meta[name="build-version"]');
}

async function untilTheServiceWorkerControlsThePage(page: Page) {
  await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true);
}

async function returnToTheApp(page: Page) {
  // Headless Chromium never hides a page, so the test announces the return to the foreground itself.
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
}

test("a new version waits until the Owner taps Neu laden, so a half-filled form is not lost", async ({
  page,
  deployment,
}) => {
  await page.goto(`${deployment.url}/sign-in`);
  await untilTheServiceWorkerControlsThePage(page);
  await expect(runningBuild(page)).toHaveAttribute("content", currentVersion);
  await page.getByLabel("Benutzername").fill("florian");

  deployment.deploy(nextBuild);
  await returnToTheApp(page);

  await expect(page.getByRole("status")).toHaveText("Neue Version verfügbarNeu laden", {
    timeout: theNewVersionInstalls,
  });
  await expect(page.getByLabel("Benutzername")).toHaveValue("florian");
  await expect(runningBuild(page)).toHaveAttribute("content", currentVersion);

  await page.getByRole("button", { name: "Neu laden" }).click();

  await expect(runningBuild(page)).toHaveAttribute("content", nextBuild.version);
  await expect(page.getByLabel("Benutzername")).toHaveValue("");
  await expect(page.getByRole("status")).toBeEmpty();
});
