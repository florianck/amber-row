import type { BrowserContext, Page } from "@playwright/test";
import {
  addABottleWithAPhoto,
  cachedPhotoStatus,
  photoShown,
  storedQuery,
  untilTheServiceWorkerControlsThePage,
} from "./offlineReading";
import { createTheFirstCabinet, registerTheFirstOwner } from "./onboarding";
import { expect, test } from "./test";
import { leaveNoTastingCounters, lineUpThroughTheApi, openTheTastings, startWithoutTastings } from "./tastings";

test.beforeEach(startWithoutTastings);

test.afterEach(leaveNoTastingCounters);

const names = ["Ardbeg 10", "Balvenie 12"];

async function addAWhiskyWithAPhoto(page: Page, name: string) {
  await addABottleWithAPhoto(page, name, "Whisky");
  const id = new URL(page.url()).pathname.split("/").at(-1) ?? "";
  await page.getByRole("link", { name: "Zurück zum Barschrank" }).click();
  return id;
}

async function aPlannedTastingWithPhotos(page: Page) {
  await page.goto("/");
  await untilTheServiceWorkerControlsThePage(page);
  await registerTheFirstOwner(page);
  await createTheFirstCabinet(page, "Zuhause");
  const cabinet = new URL(page.url()).pathname.split("/").at(-1) ?? "";
  const bottleIds: string[] = [];
  for (const name of names) {
    bottleIds.push(await addAWhiskyWithAPhoto(page, name));
  }
  return lineUpThroughTheApi(page, cabinet, { bottleIds });
}

async function openItOnce(page: Page, tasting: string) {
  await openTheTastings(page);
  await page.getByRole("link", { name: /Freitagabend/u }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Freitagabend" })).toBeVisible();
  await expect.poll(() => storedQuery(page, ["tastings", "detail", tasting])).toContain("Balvenie 12");
  const stored = await storedQuery(page, ["tastings", "detail", tasting]);
  const photos = [...stored.matchAll(/"photoUrl":"([^"]+)"/gu)].map(([, address]) => address ?? "");
  expect(photos).toHaveLength(names.length);
  for (const photo of photos) {
    await expect.poll(() => cachedPhotoStatus(page, photo)).toBe(200);
  }
}

async function goOffline(context: BrowserContext, page: Page) {
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByText(/^Offline – Stand vom/u)).toBeVisible();
}

test("offline, a Tasting opened before is guided to the end with its photos and completed once reconnected", async ({
  page,
  context,
}) => {
  const tasting = await aPlannedTastingWithPhotos(page);
  await openItOnce(page, tasting);
  await goOffline(context, page);

  await page.getByRole("link", { name: "Tasting starten" }).click();
  await expect(page.getByText("Probe 1 von 2", { exact: true })).toBeVisible();
  await photoShown(page, "Ardbeg 10");
  await page.getByRole("link", { name: "Weiter zu Probe 2" }).click();
  await photoShown(page, "Balvenie 12");
  await page.reload();
  await expect(page.getByText("Probe 2 von 2", { exact: true })).toBeVisible();
  await photoShown(page, "Balvenie 12");
  await page.getByRole("link", { name: "Zum Favoriten" }).click();

  await page.getByRole("radio", { name: /Balvenie 12/u }).check();
  const submit = page.getByRole("button", { name: "Favorit festhalten" });
  await expect(submit).toHaveAttribute("aria-disabled", "true");
  await expect(submit).toHaveAccessibleDescription("Nur mit Verbindung möglich");

  await context.setOffline(false);
  await expect(page.getByText(/^Offline – Stand vom/u)).toHaveCount(0);
  await submit.click();

  await expect(page.getByRole("region", { name: "Favorit des Abends" })).toContainText("Balvenie 12");
});
