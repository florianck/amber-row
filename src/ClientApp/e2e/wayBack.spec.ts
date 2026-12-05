import { type Locator, type Page, devices } from "@playwright/test";
import { chooseSpiritCategory } from "./bottles";
import { removeEveryOwner } from "./database";
import { createTheFirstCabinet, registerTheFirstOwner } from "./onboarding";
import { expect, test } from "./test";

const { defaultBrowserType: _, ...pixel7 } = devices["Pixel 7"];
test.use({ ...pixel7, viewport: { width: 412, height: 640 } });

test.beforeEach(async () => {
  await removeEveryOwner();
});

const bottleName = "Glenfarclas 25";
const longTexts = {
  Beschreibung:
    "Ein Speyside-Malt, der fünfundzwanzig Jahre in Oloroso-Sherryfässern gereift ist. Tiefes Mahagoni im Glas, " +
    "dunkle Früchte, Walnuss und eine Spur Rauch, die lange nachklingt. Ein Whisky für einen ruhigen Abend am Kamin.",
  Nase: "Rosinen, Feigen, Orangenschale, altes Leder, frisch gemahlener Kaffee und ein Hauch Zimt.",
  Gaumen: "Vollmundig und ölig, Sherrysüße, dunkle Schokolade, Pflaumenmus, Nelken und gerösteter Toffee.",
  Abgang: "Sehr lang und wärmend, mit Eiche, getrockneten Früchten und einer leicht pfeffrigen Würze.",
};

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

async function addTheBottleWithLongTexts(page: Page) {
  await page
    .getByRole("navigation", { name: "Barschrank" })
    .getByRole("button", { name: "Flasche hinzufügen" })
    .click();
  await page
    .getByRole("dialog", { name: "Flasche hinzufügen" })
    .getByRole("link", { name: /Ohne Foto/u })
    .click();
  await expect(page.getByRole("heading", { level: 1, name: "Flasche hinzufügen" })).toBeVisible();
  await scrollToTheEnd(page);
  await expectInReach(page.getByRole("link", { name: "Abbrechen, zurück zum Barschrank" }));
  await page.getByRole("textbox", { name: "Name", exact: true }).fill(bottleName);
  for (const [label, text] of Object.entries(longTexts)) {
    await page.getByRole("textbox", { name: label, exact: true }).fill(text);
  }
  await chooseSpiritCategory(page, "Whisky");
  await page.getByRole("button", { name: "Speichern" }).click();
  await expect(page.getByRole("heading", { level: 1, name: bottleName })).toBeVisible();
}

test("the way back stays in reach while an Owner scrolls a long Bottle page and its forms", async ({ page }) => {
  await registerTheFirstOwner(page);
  await createTheFirstCabinet(page, "Zuhause");
  await addTheBottleWithLongTexts(page);

  await scrollToTheEnd(page);
  await expectInReach(page.getByRole("link", { name: "Zurück zum Barschrank" }));

  await page.getByRole("link", { name: "Bearbeiten" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Bearbeiten" })).toBeVisible();
  await scrollToTheEnd(page);
  const closeTheForm = page.getByRole("link", { name: "Abbrechen, zurück zur Flasche" });
  await expectInReach(closeTheForm);
  await closeTheForm.click();

  await expect(page.getByRole("heading", { level: 1, name: bottleName })).toBeVisible();
  await scrollToTheEnd(page);
  await page.getByRole("link", { name: "Zurück zum Barschrank" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Zuhause" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Barschrank" })).toBeInViewport({ ratio: 1 });
});

test("the way back stays in reach while an Owner scrolls their account", async ({ page }) => {
  await page.setViewportSize({ width: 412, height: 480 });
  await registerTheFirstOwner(page);
  await createTheFirstCabinet(page, "Zuhause");
  await page.getByRole("link", { name: "Konto" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Konto" })).toBeVisible();

  await scrollToTheEnd(page);
  await expectInReach(page.getByRole("link", { name: "Zurück", exact: true }));
});

test("a Guest and the Owner previewing keep their ways back while scrolling a long Bottle", async ({
  page,
  browser,
  baseURL,
}) => {
  await registerTheFirstOwner(page);
  await createTheFirstCabinet(page, "Zuhause");
  await addTheBottleWithLongTexts(page);
  await page.getByRole("link", { name: "Zurück zum Barschrank" }).click();
  await page.getByRole("navigation", { name: "Barschrank" }).getByRole("link", { name: "Karte" }).click();
  const address = new URL((await page.getByText(/\/menu\//u).textContent()) ?? "");
  await page.getByRole("link", { name: /Als Gast ansehen/u }).click();
  await page.getByRole("link", { name: new RegExp(bottleName, "u") }).click();
  await expect(page.getByRole("heading", { level: 1, name: bottleName })).toBeVisible();

  await scrollToTheEnd(page);
  await expectInReach(page.getByRole("link", { name: "Zurück zur Karte" }));
  await expectInReach(page.getByRole("navigation", { name: "Gastansicht" }).getByRole("link"));

  const guest = await browser.newPage({
    ...pixel7,
    baseURL: baseURL ?? address.origin,
    viewport: { width: 412, height: 640 },
  });
  await guest.goto(address.pathname);
  await guest.getByRole("link", { name: new RegExp(bottleName, "u") }).click();
  await expect(guest.getByRole("heading", { level: 1, name: bottleName })).toBeVisible();
  await scrollToTheEnd(guest);
  await expectInReach(guest.getByRole("link", { name: "Zurück zur Karte" }));
  await guest.close();
});
