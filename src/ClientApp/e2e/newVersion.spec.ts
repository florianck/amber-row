import { writeFile } from "node:fs/promises";
import type { Page } from "@playwright/test";
import { currentVersion, debugSw54, expect, nextBuild, test } from "./deployment";

test.afterEach(async ({ page }, testInfo) => {
  const state = await page
    .evaluate(async () => {
      const registration = await navigator.serviceWorker.getRegistration();
      return JSON.stringify({
        active: registration?.active?.state,
        activeUrl: registration?.active?.scriptURL,
        waiting: registration?.waiting?.state,
        installing: registration?.installing?.state,
        controller: navigator.serviceWorker.controller?.state,
        visibility: document.visibilityState,
        meta: document.querySelector('meta[name="build-version"]')?.getAttribute("content"),
      });
    })
    .catch(String);
  debugSw54.push(`[DEBUG-sw54] final ${state}`);
  await writeFile(
    `test-results/sw54-${testInfo.project.name}-${String(testInfo.repeatEachIndex)}-${testInfo.status ?? ""}.log`,
    debugSw54.splice(0).join("\n"),
  );
});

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
  const cdp = await page.context().newCDPSession(page);
  cdp.on("ServiceWorker.workerVersionUpdated", ({ versions }) => {
    for (const version of versions) {
      debugSw54.push(
        `[DEBUG-sw54] ${new Date().toISOString()} version ${version.versionId} ${version.runningStatus} ${version.status} ${version.scriptURL}`,
      );
    }
  });
  cdp.on("ServiceWorker.workerErrorReported", ({ errorMessage }) => {
    debugSw54.push(
      `[DEBUG-sw54] ${new Date().toISOString()} sw error ${errorMessage.errorMessage} ${errorMessage.sourceURL}`,
    );
  });
  await cdp.send("ServiceWorker.enable");
  page.on("console", (message) => {
    debugSw54.push(`[DEBUG-sw54] ${new Date().toISOString()} console ${message.type()} ${message.text()}`);
  });
  await page.goto(`${deployment.url}/sign-in`);
  await untilTheServiceWorkerControlsThePage(page);
  await expect(runningBuild(page)).toHaveAttribute("content", currentVersion);
  await page.getByLabel("Benutzername").fill("florian");

  debugSw54.push(`[DEBUG-sw54] ${new Date().toISOString()} deploy next`);
  deployment.deploy(nextBuild);
  await returnToTheApp(page);
  debugSw54.push(`[DEBUG-sw54] ${new Date().toISOString()} returned to the app`);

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
