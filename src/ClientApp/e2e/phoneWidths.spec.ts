import type { Page } from "@playwright/test";
import { aBottlePhoto, untilAutofillHasFilledTheForm } from "./autofill";
import { resetClaude } from "./anthropicStub";
import { chooseSpiritCategory } from "./bottles";
import { removeEveryOwner, resetTheBudget } from "./database";
import { createTheFirstCabinet, registerTheFirstOwner } from "./onboarding";
import { expect, test } from "./test";

const phoneWidths = [320, 360, 390, 430];
const phone = { width: 360, height: 780 };

const longCabinetName = "Wohnzimmerbarschrankmitglastürenimkeller";
const longBottleName =
  "Glenfarclas-Family-Cask-1959-Single-Cask-No-3227-Bottled-For-The-Ancient-Society-Of-Very-Long-Names";
const longTexts = {
  "Hersteller oder Brennerei": "J.&G.Grant-Glenfarclas-Distillery-Ballindalloch-Banffshire-Scotland",
  Stil: "Single-Highland-Malt-Scotch-Whisky-From-Oloroso-Sherry-Butts",
  Region: "Speyside-Ballindalloch-Banffshire-Highlands-Scotland-Europe",
  Beschreibung: "https://www.glenfarclas.com/en/whisky/family-casks/1959-cask-3227-tasting-notes-and-history",
  Nase: "Sherrysüßetrockenfrüchteorangenschalenzimtundaltesleder",
  "Alter (Jahre)": "100",
  "Alkohol (% vol.)": "100",
  "Inhalt (ml)": "10000",
};

test.use({ viewport: phone });

test.beforeEach(async () => {
  await removeEveryOwner();
  await resetTheBudget();
  await resetClaude();
});

async function expectNoSidewaysScrolling(page: Page, screen: string) {
  for (const width of phoneWidths) {
    await page.setViewportSize({ width, height: phone.height });
    const { scrollWidth, innerWidth } = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    expect.soft(innerWidth, `${screen} at ${width.toString()} px zooms out`).toBe(width);
    expect.soft(scrollWidth, `${screen} at ${width.toString()} px scrolls sideways`).toBeLessThanOrEqual(innerWidth);
  }
  await page.setViewportSize(phone);
}

const addABottle = (page: Page) =>
  page.getByRole("navigation", { name: "Barschrank" }).getByRole("button", { name: "Flasche hinzufügen" });
const addSheet = (page: Page) => page.getByRole("dialog", { name: "Flasche hinzufügen" });

async function openTheNewBottleFormWithLongValues(page: Page) {
  await registerTheFirstOwner(page);
  await createTheFirstCabinet(page, longCabinetName);
  await addABottle(page).click();
  await addSheet(page)
    .getByRole("link", { name: /Ohne Foto/u })
    .click();
  await page.getByRole("textbox", { name: "Name", exact: true }).fill(longBottleName);
  for (const [label, value] of Object.entries(longTexts)) {
    await page.getByRole("textbox", { name: label, exact: true }).fill(value);
  }
  await page.getByRole("combobox", { name: "Land" }).selectOption({ label: "Bosnien und Herzegowina" });
  await chooseSpiritCategory(page, "Whisky");
}

async function saveTheLongNamedBottle(page: Page) {
  await page.getByRole("button", { name: "Speichern" }).click();
  await expect(page.getByRole("heading", { level: 1, name: longBottleName })).toBeVisible();
}

test("the Bottle form with long values and a Bottle with a very long name never scroll sideways", async ({ page }) => {
  await openTheNewBottleFormWithLongValues(page);
  await expectNoSidewaysScrolling(page, "the new-Bottle form");

  await saveTheLongNamedBottle(page);
  await expectNoSidewaysScrolling(page, "the Bottle page");

  await page.getByRole("link", { name: "Bearbeiten" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Bearbeiten" })).toBeVisible();
  await expectNoSidewaysScrolling(page, "the edit form");

  await page.getByRole("link", { name: "Abbrechen, zurück zur Flasche" }).click();
  await page.getByRole("link", { name: "Zurück zum Barschrank" }).click();
  await expect(page.getByRole("link", { name: new RegExp(longBottleName, "u") })).toBeVisible();
  await expectNoSidewaysScrolling(page, "the Cabinet");
});

test("the form Autofill filled in and marked never scrolls sideways", async ({ page }) => {
  await registerTheFirstOwner(page);
  await createTheFirstCabinet(page, "Zuhause");
  await addABottle(page).click();
  const chooser = page.waitForEvent("filechooser");
  await addSheet(page)
    .getByRole("button", { name: /Aus Fotos wählen/u })
    .click();
  await (await chooser).setFiles(await aBottlePhoto(page));
  await untilAutofillHasFilledTheForm(page);
  await expect(page.getByRole("combobox", { name: "Land" })).toHaveAccessibleDescription("Ergänzt – bitte prüfen");

  await expectNoSidewaysScrolling(page, "the Autofill form");
});

test("an Owner's other screens never scroll sideways, even with a long Cabinet name", async ({ page }) => {
  await registerTheFirstOwner(page);
  await createTheFirstCabinet(page, longCabinetName);
  await expectNoSidewaysScrolling(page, "the empty Cabinet");

  await addABottle(page).click();
  await expect(addSheet(page)).toBeVisible();
  await expectNoSidewaysScrolling(page, "the add-a-Bottle sheet");
  await addSheet(page)
    .getByRole("link", { name: /Foto aufnehmen/u })
    .click();
  await expect(page.getByRole("button", { name: "Auslösen" })).toBeVisible();
  await expectNoSidewaysScrolling(page, "the camera");
  await page.getByRole("link", { name: "Abbrechen" }).click();

  await page.getByRole("button", { name: longCabinetName }).click();
  await expectNoSidewaysScrolling(page, "the Cabinet switcher");
  await page
    .getByRole("dialog", { name: "Barschränke" })
    .getByRole("link", { name: /Einstellungen/u })
    .click();
  await expectNoSidewaysScrolling(page, "the Cabinet settings");
  await page.getByRole("link", { name: "Zurück zum Barschrank" }).click();

  await page.getByRole("navigation", { name: "Barschrank" }).getByRole("link", { name: "Karte" }).click();
  await expect(page.getByRole("img", { name: `QR-Code der Karte von ${longCabinetName}` })).toBeVisible();
  await expectNoSidewaysScrolling(page, "the Menu sharing");

  await page.goto("/account");
  await page.getByRole("button", { name: "Einladung erstellen" }).click();
  await expect(page.getByRole("heading", { name: "Dein Einladungslink" })).toBeVisible();
  await expectNoSidewaysScrolling(page, "the account with an Invitation link");

  await page.goto("/cabinets/new");
  await expect(page.getByRole("heading", { level: 1, name: "Neuer Barschrank" })).toBeVisible();
  await expectNoSidewaysScrolling(page, "the new-Cabinet form");
});

test("a Guest's Menu and the signed-out screens never scroll sideways", async ({ page, browser, baseURL }) => {
  await openTheNewBottleFormWithLongValues(page);
  await saveTheLongNamedBottle(page);
  await page.getByRole("link", { name: "Zurück zum Barschrank" }).click();
  await page.getByRole("navigation", { name: "Barschrank" }).getByRole("link", { name: "Karte" }).click();
  const address = new URL((await page.getByText(/\/menu\//u).textContent()) ?? "");
  await page.getByRole("link", { name: /Als Gast ansehen/u }).click();
  await expect(page.getByRole("navigation", { name: "Gastansicht" })).toBeVisible();
  await expectNoSidewaysScrolling(page, "the Owner's preview of the Menu");
  await page.getByRole("link", { name: new RegExp(longBottleName, "u") }).click();
  await expect(page.getByRole("heading", { level: 1, name: longBottleName })).toBeVisible();
  await expectNoSidewaysScrolling(page, "the Owner's preview of a Bottle");

  const guest = await browser.newPage({ baseURL: baseURL ?? address.origin, viewport: phone });
  await guest.goto(address.pathname);
  await expect(guest.getByRole("heading", { level: 1, name: longCabinetName })).toBeVisible();
  await expectNoSidewaysScrolling(guest, "the guest Menu");
  await guest.getByRole("link", { name: new RegExp(longBottleName, "u") }).click();
  await expect(guest.getByRole("heading", { level: 1, name: longBottleName })).toBeVisible();
  await expectNoSidewaysScrolling(guest, "the guest's Bottle page");

  for (const screen of ["/", "/sign-in", "/sign-up", "/password-reset"]) {
    await guest.goto(screen);
    await expect(guest.getByRole("heading", { level: 1 })).toBeVisible();
    await expectNoSidewaysScrolling(guest, screen);
  }
  await guest.close();
});
