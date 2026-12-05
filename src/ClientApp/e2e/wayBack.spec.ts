import type { Locator, Page } from "@playwright/test";
import { addABottleThroughTheApi } from "./bottles";
import { removeEveryOwner } from "./database";
import { createTheFirstCabinet, registerTheFirstOwner } from "./onboarding";
import { expect, test } from "./test";

test.use({ viewport: { width: 412, height: 640 } });

test.beforeEach(async () => {
  await removeEveryOwner();
});

const longTexts = {
  language: "de",
  description:
    "Ein Speyside-Malt, der fünfundzwanzig Jahre in Oloroso-Sherryfässern gereift ist. Tiefes Mahagoni im Glas, " +
    "dunkle Früchte, Walnuss und eine Spur Rauch, die lange nachklingt. Ein Whisky für einen ruhigen Abend am Kamin.",
  nose: "Rosinen, Feigen, Orangenschale, altes Leder, frisch gemahlener Kaffee und ein Hauch Zimt.",
  palate: "Vollmundig und ölig, Sherrysüße, dunkle Schokolade, Pflaumenmus, Nelken und gerösteter Toffee.",
  finish: "Sehr lang und wärmend, mit Eiche, getrockneten Früchten und einer leicht pfeffrigen Würze.",
};

async function aBottleWithLongTexts(page: Page): Promise<{ cabinetId: string; bottleId: string }> {
  const cabinetId = new URL(page.url()).pathname.split("/").at(-1) ?? "";
  const bottleId = await addABottleThroughTheApi(page, cabinetId, {
    name: "Glenfarclas 25",
    spiritCategory: "whisky",
    texts: [longTexts],
  });
  return { cabinetId, bottleId };
}

async function scrollToTheEnd(page: Page) {
  await page.evaluate(() => {
    window.scrollTo(0, document.documentElement.scrollHeight);
  });
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(100);
}

async function expectInReach(way: Locator) {
  await expect(way).toBeInViewport({ ratio: 1 });
  await way.click({ trial: true });
}

test("the way back stays in reach while scrolling a long Bottle, its edit form, the Guest's view and the account", async ({
  page,
}) => {
  await registerTheFirstOwner(page);
  await createTheFirstCabinet(page, "Zuhause");
  const { cabinetId, bottleId } = await aBottleWithLongTexts(page);

  await page.goto(`/bottles/${bottleId}`);
  await expect(page.getByRole("heading", { level: 1, name: "Glenfarclas 25" })).toBeVisible();
  await scrollToTheEnd(page);
  await expectInReach(page.getByRole("link", { name: "Zurück zum Barschrank" }));

  await page.getByRole("link", { name: "Bearbeiten" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Bearbeiten" })).toBeVisible();
  await scrollToTheEnd(page);
  await expectInReach(page.getByRole("link", { name: "Abbrechen, zurück zur Flasche" }));

  await page.goto(`/menu/${cabinetId}/${bottleId}?preview=true`);
  await expect(page.getByRole("heading", { level: 1, name: "Glenfarclas 25" })).toBeVisible();
  await scrollToTheEnd(page);
  await expectInReach(page.getByRole("link", { name: "Zurück zur Karte" }));
  await expectInReach(page.getByRole("navigation", { name: "Gastansicht" }).getByRole("link"));

  await page.setViewportSize({ width: 412, height: 480 });
  await page.goto("/account");
  await expect(page.getByRole("heading", { level: 1, name: "Konto" })).toBeVisible();
  await scrollToTheEnd(page);
  await expectInReach(page.getByRole("link", { name: "Zurück", exact: true }));
});
