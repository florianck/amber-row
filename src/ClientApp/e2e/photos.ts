import type { Page } from "@playwright/test";
import { untilAutofillHasFilledTheForm } from "./autofill";
import { chooseSpiritCategory } from "./bottles";
import { createTheFirstCabinet, registerTheFirstOwner } from "./onboarding";
import { expect } from "./test";

export async function openANewCabinet(page: Page) {
  await registerTheFirstOwner(page);
  await createTheFirstCabinet(page, "Zuhause");
  await expect(page.getByRole("heading", { name: "Noch keine Flaschen" })).toBeVisible();
}

export async function openTheAddSheet(page: Page) {
  await page
    .getByRole("navigation", { name: "Barschrank" })
    .getByRole("button", { name: "Flasche hinzufügen" })
    .click();
  return page.getByRole("dialog", { name: "Flasche hinzufügen" });
}

// A large, detailed photo like a phone camera takes: 3,000 × 4,000 px of noise that JPEG cannot squeeze much.
export async function aPhoneSizedPhoto(page: Page) {
  const base64 = await page.evaluate(async () => {
    const canvas = new OffscreenCanvas(3000, 4000);
    const context = canvas.getContext("2d");
    if (context === null) {
      throw new Error("No 2D canvas in this browser.");
    }
    const pixels = context.createImageData(canvas.width, canvas.height);
    for (let index = 0; index < pixels.data.length; index += 1) {
      pixels.data[index] = index % 4 === 3 ? 255 : Math.floor(Math.random() * 256);
    }
    context.putImageData(pixels, 0, 0);
    const jpeg = await canvas.convertToBlob({ type: "image/jpeg", quality: 0.95 });
    const bytes = new Uint8Array(await jpeg.arrayBuffer());
    let binary = "";
    for (const byte of bytes) {
      binary += String.fromCodePoint(byte);
    }
    return btoa(binary);
  });
  return { name: "metaxa.jpg", mimeType: "image/jpeg", buffer: Buffer.from(base64, "base64") };
}

export async function chooseFromTheLibrary(
  page: Page,
  open: () => Promise<void>,
  file: Parameters<Page["setInputFiles"]>[1],
) {
  const chooser = page.waitForEvent("filechooser");
  await open();
  await (await chooser).setFiles(file);
}

export async function saveTheBottle(page: Page, name: string, category: string) {
  await untilAutofillHasFilledTheForm(page);
  await page.getByRole("textbox", { name: "Name", exact: true }).fill(name);
  await chooseSpiritCategory(page, category);
  await expect(page.getByText("Foto wird hochgeladen …")).toHaveCount(0);
  await page.getByRole("button", { name: "Speichern" }).click();
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
}

export async function photoOnThePage(page: Page, name: string, alt = `Foto von ${name}`) {
  const photo = page.getByRole("img", { name: alt });
  await expect(photo).toBeVisible();
  await expect.poll(() => photo.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
  return photo;
}
