import type { Page } from "@playwright/test";
import { claudeAnswers, resetClaude } from "./anthropicStub";
import { chooseSpiritCategory } from "./bottles";
import { removeEveryOwner, resetTheBudget, useUpTheAllowanceOfEveryOwner, useUpTheBudget } from "./database";
import { createTheFirstCabinet, registerTheFirstOwner } from "./onboarding";
import { expect, test } from "./test";

test.beforeEach(async () => {
  await removeEveryOwner();
  await resetTheBudget();
  await resetClaude();
});

test.afterEach(async () => {
  await resetTheBudget();
  await resetClaude();
});

const month = (offset = 0) => {
  const now = new Date();
  const berlin = new Intl.DateTimeFormat("de-DE", { timeZone: "Europe/Berlin", month: "numeric", year: "numeric" })
    .formatToParts(now)
    .reduce<Record<string, number>>((parts, part) => ({ ...parts, [part.type]: Number(part.value) }), {});
  return new Intl.DateTimeFormat("de-DE", { month: "long", timeZone: "UTC" }).format(
    Date.UTC(berlin["year"] ?? 0, (berlin["month"] ?? 1) - 1 + offset, 1),
  );
};

// A small photo is enough here: the stub answers whatever it shows.
async function aBottlePhoto(page: Page) {
  const base64 = await page.evaluate(async () => {
    const canvas = new OffscreenCanvas(300, 400);
    const context = canvas.getContext("2d");
    if (context === null) {
      throw new Error("No 2D canvas in this browser.");
    }
    context.fillStyle = "#8a5a1c";
    context.fillRect(100, 60, 100, 320);
    const jpeg = await canvas.convertToBlob({ type: "image/jpeg", quality: 0.9 });
    const bytes = new Uint8Array(await jpeg.arrayBuffer());
    let binary = "";
    for (const byte of bytes) {
      binary += String.fromCodePoint(byte);
    }
    return btoa(binary);
  });
  return { name: "lagavulin.jpg", mimeType: "image/jpeg", buffer: Buffer.from(base64, "base64") };
}

async function openANewCabinet(page: Page) {
  await registerTheFirstOwner(page);
  await createTheFirstCabinet(page, "Zuhause");
  await expect(page.getByRole("heading", { name: "Noch keine Flaschen" })).toBeVisible();
}

async function addAPhotoFromTheLibrary(page: Page) {
  await page
    .getByRole("navigation", { name: "Barschrank" })
    .getByRole("button", { name: "Flasche hinzufügen" })
    .click();
  const chooser = page.waitForEvent("filechooser");
  await page
    .getByRole("dialog", { name: "Flasche hinzufügen" })
    .getByRole("button", { name: /Aus Fotos wählen/u })
    .click();
  await (await chooser).setFiles(await aBottlePhoto(page));
}

const panel = (page: Page) => page.getByRole("region", { name: "Automatisch ausfüllen" });
const field = (page: Page, name: string) => page.getByRole("textbox", { name, exact: true });

test("Autofill fills the form from the photo, marks every field, and the Owner saves the Bottle", async ({ page }) => {
  await openANewCabinet(page);

  await addAPhotoFromTheLibrary(page);

  await expect(panel(page).getByText("Automatisch ausgefüllt")).toBeVisible();
  await expect(panel(page).getByText(`Noch 29 von 30 im ${month()}`)).toBeVisible();
  await expect(field(page, "Name")).toHaveValue("Lagavulin 16");
  await expect(field(page, "Name")).toHaveAccessibleDescription("Vorschlag");
  await expect(page.getByRole("combobox", { name: "Land" })).toHaveValue("GB");
  await expect(page.getByRole("combobox", { name: "Land" })).toHaveAccessibleDescription("Ergänzt – bitte prüfen");
  await expect(field(page, "Alkohol (% vol.)")).toHaveValue("43");
  await expect(field(page, "Inhalt (ml)")).toHaveValue("");
  await expect(field(page, "Inhalt (ml)")).toHaveAccessibleDescription("Nicht erkannt");
  await expect(page.getByRole("button", { name: "Spirituosenart Whisky" })).toBeVisible();

  await page.getByRole("button", { name: "Speichern" }).click();

  await expect(page.getByRole("heading", { level: 1, name: "Lagavulin 16" })).toBeVisible();
  await expect(page.getByText("Ein kraftvoller Islay-Malt", { exact: false })).toBeVisible();
});

test("Autofill never overwrites what the Owner typed before the photo", async ({ page }) => {
  await openANewCabinet(page);
  await page
    .getByRole("navigation", { name: "Barschrank" })
    .getByRole("button", { name: "Flasche hinzufügen" })
    .click();
  await page
    .getByRole("dialog", { name: "Flasche hinzufügen" })
    .getByRole("link", { name: /Ohne Foto/u })
    .click();
  await field(page, "Name").fill("Lagavulin Distillers Edition");
  await chooseSpiritCategory(page, "Whisky");

  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Foto hinzufügen" }).click();
  await (await chooser).setFiles(await aBottlePhoto(page));

  await expect(panel(page).getByText("Automatisch ausgefüllt")).toBeVisible();
  await expect(field(page, "Name")).toHaveValue("Lagavulin Distillers Edition");
  await expect(field(page, "Name")).not.toHaveAccessibleDescription("Vorschlag");
  await expect(field(page, "Hersteller oder Brennerei")).toHaveValue("Lagavulin");
});

test("a photo without a spirit says so and leaves the form empty", async ({ page }) => {
  await claudeAnswers("nothing-recognised");
  await openANewCabinet(page);

  await addAPhotoFromTheLibrary(page);

  await expect(panel(page).getByText("Auf dem Foto wurde keine Spirituose erkannt.")).toBeVisible();
  await expect(panel(page).getByText(`Noch 29 von 30 im ${month()}`)).toBeVisible();
  await expect(field(page, "Name")).toHaveValue("");
});

test("Claude not answering in time costs nothing, and trying again fills the form", async ({ page }) => {
  await claudeAnswers("timeout");
  await openANewCabinet(page);

  await addAPhotoFromTheLibrary(page);

  await expect(panel(page).getByText("Wird automatisch ausgefüllt …")).toBeVisible();
  await expect(field(page, "Name")).toBeEditable();
  await expect(panel(page).getByText("Automatisch ausfüllen hat gerade nicht geklappt.")).toBeVisible({
    timeout: 15_000,
  });
  await expect(panel(page).getByText(`Noch 30 von 30 im ${month()}`)).toBeVisible();
  await claudeAnswers("bottle-recognised");
  await panel(page).getByRole("button", { name: "Erneut versuchen" }).click();

  await expect(field(page, "Name")).toHaveValue("Lagavulin 16");
  await expect(panel(page).getByText(`Noch 29 von 30 im ${month()}`)).toBeVisible();
});

test("an outage at Claude shows the failure with a way to try again", async ({ page }) => {
  await claudeAnswers("overloaded");
  await openANewCabinet(page);

  await addAPhotoFromTheLibrary(page);

  await expect(panel(page).getByText("Automatisch ausfüllen hat gerade nicht geklappt.")).toBeVisible();
  await expect(panel(page).getByRole("button", { name: "Erneut versuchen" })).toBeVisible();
  await expect(panel(page).getByText(`Noch 30 von 30 im ${month()}`)).toBeVisible();
});

test("the workspace spend limit at Claude is a failure that costs the Owner nothing", async ({ page }) => {
  await claudeAnswers("spend-limit-reached");
  await openANewCabinet(page);

  await addAPhotoFromTheLibrary(page);

  await expect(panel(page).getByText("Automatisch ausfüllen hat gerade nicht geklappt.")).toBeVisible();
  await expect(panel(page).getByText(`Noch 30 von 30 im ${month()}`)).toBeVisible();
});

test("with the Budget used up for everyone the Owner adds the Bottle by hand", async ({ page }) => {
  await openANewCabinet(page);
  await useUpTheBudget();

  await addAPhotoFromTheLibrary(page);

  await expect(
    panel(page).getByText(
      `Autofill-Budget aller Besitzer für ${month()} aufgebraucht – ab 1. ${month(1)} wieder verfügbar. Dein eigenes Kontingent bleibt unberührt. Du kannst die Flasche von Hand anlegen.`,
    ),
  ).toBeVisible();
  await expect(field(page, "Name")).toHaveValue("");
  await field(page, "Name").fill("Metaxa 12 Stars");
  await chooseSpiritCategory(page, "Brandy & Cognac");
  await page.getByRole("button", { name: "Speichern" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Metaxa 12 Stars" })).toBeVisible();
});

test("with the Allowance used up the Owner keeps the photo and adds the Bottle by hand", async ({ page }) => {
  await openANewCabinet(page);
  await useUpTheAllowanceOfEveryOwner(30);

  await addAPhotoFromTheLibrary(page);

  await expect(
    panel(page).getByText(
      `Autofill-Kontingent für ${month()} aufgebraucht – ab 1. ${month(1)} wieder verfügbar. Du kannst die Flasche von Hand anlegen.`,
    ),
  ).toBeVisible();
  await expect(page.getByRole("img", { name: "Dein Foto der Flasche" })).toBeVisible();
  await expect(field(page, "Name")).toHaveValue("");
  await field(page, "Name").fill("Talisker 10");
  await chooseSpiritCategory(page, "Whisky");
  await page.getByRole("button", { name: "Speichern" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Talisker 10" })).toBeVisible();
});
