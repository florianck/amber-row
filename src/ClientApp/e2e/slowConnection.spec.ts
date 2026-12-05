import type { Page } from "@playwright/test";
import { addABottleThroughTheApi } from "./bottles";
import { removeEveryOwner } from "./database";
import { createTheFirstCabinet, registerTheFirstOwner } from "./onboarding";
import { expect, test } from "./test";

test.use({ viewport: { width: 412, height: 640 } });

test.beforeEach(async () => {
  await removeEveryOwner();
});

const names = Array.from({ length: 14 }, (_, index) => `Flasche ${String(index + 1).padStart(2, "0")}`);

async function aCabinetFullOfBottles(page: Page): Promise<void> {
  await registerTheFirstOwner(page);
  await createTheFirstCabinet(page, "Zuhause");
  const cabinetId = new URL(page.url()).pathname.split("/").at(-1) ?? "";
  for (const name of names) {
    await addABottleThroughTheApi(page, cabinetId, { name, spiritCategory: "whisky" });
  }
  await page.reload();
  await expect(page.getByRole("link", { name: /Flasche 14/u })).toBeVisible();
}

async function aServerThatHoldsItsAnswers(page: Page): Promise<() => Promise<void>> {
  let answer: (() => void) | undefined;
  const answered = new Promise<void>((resolve) => {
    answer = resolve;
  });
  await page.route("**/api/**", async (route) => {
    await answered;
    await route.continue();
  });
  return async () => {
    answer?.();
    await page.unrouteAll({ behavior: "wait" });
  };
}

const scrolled = (page: Page) => page.evaluate(() => Math.round(window.scrollY));

test("on a slow connection, a Bottle seen before opens at once and the list keeps its place on the way back", async ({
  page,
}) => {
  await aCabinetFullOfBottles(page);
  const row = page.getByRole("link", { name: /Flasche 12/u });
  await row.scrollIntoViewIfNeeded();
  await page.evaluate(() => {
    window.scrollBy(0, 120);
  });
  const place = await scrolled(page);
  expect(place).toBeGreaterThan(300);
  await row.click();
  await expect(page.getByRole("heading", { level: 1, name: "Flasche 12" })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("heading", { level: 1, name: "Zuhause" })).toBeVisible();
  const answer = await aServerThatHoldsItsAnswers(page);

  await row.click();
  await expect(page.getByRole("heading", { level: 1, name: "Flasche 12" })).toBeVisible();
  await page.goBack();

  await expect(page.getByRole("heading", { level: 1, name: "Zuhause" })).toBeVisible();
  await expect.poll(() => scrolled(page)).toBe(place);
  await answer();
});

test("a tap on a screen still loading shows at once that it is on its way", async ({ page }) => {
  await aCabinetFullOfBottles(page);
  const loading = page.getByRole("progressbar", { name: "Wird geladen" });
  await expect(loading).toHaveCount(0);
  const answer = await aServerThatHoldsItsAnswers(page);

  await page.getByRole("link", { name: /Flasche 03/u }).click();

  await expect(loading).toBeVisible();
  await answer();
  await expect(page.getByRole("heading", { level: 1, name: "Flasche 03" })).toBeVisible();
  await expect(loading).toHaveCount(0);
});
