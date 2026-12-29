import type { Page } from "@playwright/test";
import { addABottleByHand } from "./bottles";
import { removeEveryOwner } from "./database";
import { createTheFirstCabinet, registerTheFirstOwner } from "./onboarding";
import { expect, test } from "./test";

test.beforeEach(async () => {
  await removeEveryOwner();
});

function keptOnTheDevice(page: Page): Promise<string> {
  return page.evaluate(
    () =>
      new Promise<string>((resolve) => {
        const opening = indexedDB.open("amber-row");
        opening.addEventListener("success", () => {
          const reading = opening.result
            .transaction("offline-cache")
            .objectStore("offline-cache")
            .get("REACT_QUERY_OFFLINE_CACHE");
          reading.addEventListener("success", () => {
            resolve(String(reading.result ?? ""));
          });
        });
      }),
  );
}

test("a session ended elsewhere leads to signing in and leaves nothing on the device", async ({ page, context }) => {
  await page.clock.install();
  await registerTheFirstOwner(page);
  await createTheFirstCabinet(page, "Zuhause");
  await addABottleByHand(page, "Talisker 10", "Whisky");
  await expect.poll(() => keptOnTheDevice(page)).toContain("Talisker 10");
  await context.clearCookies();
  // A tap asks again only for what was answered more than 5 seconds ago.
  await page.clock.fastForward("00:06");

  await page.getByRole("link", { name: /Talisker 10/u }).click();

  await expect(page.getByRole("button", { name: "Anmelden" })).toBeVisible();
  await expect.poll(() => keptOnTheDevice(page)).not.toContain("Talisker 10");
});
