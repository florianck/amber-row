import type { Page } from "@playwright/test";
import { currentVersion, expect, nextBuild, test } from "./deployment";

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

  const before = await (await fetch(`${deployment.url}/sw.js`)).text();
  deployment.deploy(nextBuild);
  const after = await (await fetch(`${deployment.url}/sw.js`)).text();
  const nextIndex = await (await fetch(`${deployment.url}/index.html`)).text();
  expect({ same: before === after, meta: /build-version" content="([^"]+)"/u.exec(nextIndex)?.[1] }).toEqual({
    same: false,
    meta: nextBuild.version,
  });
  await returnToTheApp(page);
  await expect
    .poll(
      () =>
        page.evaluate(async () => {
          const registration = await navigator.serviceWorker.getRegistration();
          return JSON.stringify({
            active: registration?.active?.state,
            waiting: registration?.waiting?.state,
            installing: registration?.installing?.state,
            visibility: document.visibilityState,
          });
        }),
      { timeout: 15_000 },
    )
    .toContain('"waiting":"installed"');

  await expect(page.getByRole("status")).toHaveText("Neue Version verfügbarNeu laden");
  await expect(page.getByLabel("Benutzername")).toHaveValue("florian");
  await expect(runningBuild(page)).toHaveAttribute("content", currentVersion);

  await page.getByRole("button", { name: "Neu laden" }).click();

  await expect(runningBuild(page)).toHaveAttribute("content", nextBuild.version);
  await expect(page.getByLabel("Benutzername")).toHaveValue("");
  await expect(page.getByRole("status")).toBeEmpty();
});
