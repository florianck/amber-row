import type { Page } from "@playwright/test";
import { claudeRequestCount, resetClaude } from "./anthropicStub";
import { untilAutofillHasFilledTheForm } from "./autofill";
import { removeEveryOwner } from "./database";
import {
  aPhoneSizedPhoto,
  chooseFromTheLibrary,
  openANewCabinet,
  openTheAddSheet,
  photoOnThePage,
  saveTheBottle,
} from "./photos";
import { expect, test } from "./test";

const aboutOneMegabyte = 1_000_000;

test.beforeEach(async () => {
  await removeEveryOwner();
  await resetClaude();
});

async function openTheCropStep(page: Page, position = 1) {
  await page.getByRole("button", { name: `Foto ${String(position)} zuschneiden` }).click();
  const step = page.getByRole("dialog", { name: "Foto zuschneiden" });
  await expect
    .poll(() => step.getByRole("img").evaluate((image: HTMLImageElement) => image.naturalWidth))
    .toBeGreaterThan(0);
  await expect(step.getByRole("button", { name: "Übernehmen" })).toBeEnabled();
  return step;
}

test("an Owner turns the Main Photo by 90° and crops it to a 3:4 portrait that the list and the Guest Menu show", async ({
  page,
}) => {
  await openANewCabinet(page);
  await chooseFromTheLibrary(
    page,
    () => openTheAddSheet(page).then((sheet) => sheet.getByRole("button", { name: /Aus Fotos wählen/u }).click()),
    await aPhoneSizedPhoto(page),
  );
  await saveTheBottle(page, "Metaxa 12 Stars", "Brandy & Cognac");
  const uncropped = (await (await photoOnThePage(page, "Metaxa 12 Stars")).getAttribute("src")) ?? "";
  await page.getByRole("link", { name: "Bearbeiten" }).click();
  const mainPhoto = page.getByRole("img", { name: "Foto 1 von Metaxa 12 Stars" });

  const cancelled = await openTheCropStep(page);
  await expect(
    cancelled.getByText("Der Zuschnitt ersetzt das Foto, das Original wird nicht aufbewahrt."),
  ).toBeVisible();
  await cancelled.getByRole("button", { name: "Abbrechen" }).click();
  await expect(cancelled).toBeHidden();
  await expect(mainPhoto).toHaveAttribute("src", uncropped);

  const step = await openTheCropStep(page);
  await step.getByRole("button", { name: "Um 90° drehen" }).click();
  await step.getByRole("button", { name: "Übernehmen" }).click();
  await expect(step).toBeHidden();
  await expect(mainPhoto).not.toHaveAttribute("src", uncropped);
  const cropped = (await mainPhoto.getAttribute("src")) ?? "";
  expect(cropped).toMatch(/\/[0-9a-f]{32}$/u);
  await expect.poll(() => mainPhoto.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
  expect(await mainPhoto.evaluate((image: HTMLImageElement) => [image.naturalWidth, image.naturalHeight])).toEqual([
    1125, 1500,
  ]);
  const stored = await page.request.get(cropped);
  expect(stored.headers()["content-type"]).toBe("image/jpeg");
  expect((await stored.body()).length).toBeLessThanOrEqual(aboutOneMegabyte);
  await expect(page.getByRole("button", { name: "Foto 1 als Hauptfoto" })).toHaveAttribute("aria-pressed", "true");

  await page.getByRole("link", { name: "Abbrechen, zurück zur Flasche" }).click();
  await page.getByRole("link", { name: "Zurück zum Barschrank" }).click();
  const row = page.getByRole("region", { name: "Brandy & Cognac" }).getByRole("link", { name: /Metaxa 12 Stars/u });
  await expect(row.locator("img")).toHaveAttribute("src", cropped);
  await page.getByRole("navigation", { name: "Barschrank" }).getByRole("link", { name: "Karte" }).click();
  await page.getByRole("link", { name: /Als Gast ansehen/u }).click();
  await expect(page.getByRole("link", { name: /Metaxa 12 Stars/u }).locator("img")).toHaveAttribute("src", cropped);
});

test("an Owner photographs front and back, stars the back and crops it before saving, and Autofill reads only once", async ({
  page,
}) => {
  await openANewCabinet(page);
  await (await openTheAddSheet(page)).getByRole("link", { name: /Foto aufnehmen/u }).click();
  const camera = page.getByLabel("Foto aufnehmen");
  await expect.poll(() => camera.evaluate((video: HTMLVideoElement) => video.videoWidth)).toBeGreaterThan(0);
  await page.getByRole("button", { name: "Auslösen" }).click();
  await expect(page.getByText("Foto 1 von 3 aufgenommen")).toBeVisible();
  await page.getByRole("button", { name: "Auslösen" }).click();
  await expect(page.getByText("Foto 2 von 3 aufgenommen")).toBeVisible();
  await page.getByRole("button", { name: "Fertig" }).click();
  await untilAutofillHasFilledTheForm(page);
  await page.getByRole("button", { name: "Foto 2 als Hauptfoto" }).click();

  const step = await openTheCropStep(page, 2);
  await step.getByRole("button", { name: "Übernehmen" }).click();
  await expect(step).toBeHidden();
  await expect(page.getByText("Foto wird hochgeladen …")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Foto 2 als Hauptfoto" })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("textbox", { name: "Name", exact: true }).fill("Lagavulin 16");
  await page.getByRole("button", { name: "Speichern" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Lagavulin 16" })).toBeVisible();

  const mainPhoto = await photoOnThePage(page, "Lagavulin 16", "Foto 1 von Lagavulin 16");
  const aspect = await mainPhoto.evaluate((image: HTMLImageElement) => image.naturalWidth / image.naturalHeight);
  expect(aspect).toBeCloseTo(3 / 4, 2);
  expect(await claudeRequestCount()).toBe(1);
});
