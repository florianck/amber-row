import type { Page } from "@playwright/test";
import { untilAutofillHasFilledTheForm } from "./autofill";
import { chooseSpiritCategory } from "./bottles";
import { expect } from "./test";

export async function untilTheServiceWorkerControlsThePage(page: Page) {
  await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true);
}

export async function aBottlePhoto(page: Page) {
  const base64 = await page.evaluate(async () => {
    const canvas = new OffscreenCanvas(600, 800);
    const context = canvas.getContext("2d");
    if (context === null) {
      throw new Error("No 2D canvas in this browser.");
    }
    context.fillStyle = "#b06a1c";
    context.fillRect(0, 0, canvas.width, canvas.height);
    const jpeg = await canvas.convertToBlob({ type: "image/jpeg", quality: 0.9 });
    const bytes = new Uint8Array(await jpeg.arrayBuffer());
    let binary = "";
    for (const byte of bytes) {
      binary += String.fromCodePoint(byte);
    }
    return btoa(binary);
  });
  return { name: "metaxa.jpg", mimeType: "image/jpeg", buffer: Buffer.from(base64, "base64") };
}

export async function addABottleWithAPhoto(page: Page, name: string, category = "Brandy & Cognac") {
  const photo = await aBottlePhoto(page);
  await page
    .getByRole("navigation", { name: "Barschrank" })
    .getByRole("button", { name: "Flasche hinzufügen" })
    .click();
  const chooser = page.waitForEvent("filechooser");
  await page
    .getByRole("dialog", { name: "Flasche hinzufügen" })
    .getByRole("button", { name: /Aus Fotos wählen/u })
    .click();
  await (await chooser).setFiles(photo);
  await untilAutofillHasFilledTheForm(page);
  await page.getByRole("textbox", { name: "Name", exact: true }).fill(name);
  await chooseSpiritCategory(page, category);
  await expect(page.getByText("Foto wird hochgeladen …")).toHaveCount(0);
  await page.getByRole("button", { name: "Speichern" }).click();
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
}

export async function photoShown(page: Page, name: string) {
  const photo = page.getByRole("img", { name: `Foto von ${name}` });
  await expect(photo).toBeVisible();
  await expect.poll(() => photo.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
}

export function offlineData(page: Page) {
  return page.evaluate(async () => {
    const databases = await indexedDB.databases();
    if (!databases.some((database) => database.name === "amber-row")) {
      return "";
    }
    return new Promise<string>((resolve, reject) => {
      const opening = indexedDB.open("amber-row");
      opening.addEventListener("success", () => {
        const reading = opening.result
          .transaction("offline-cache")
          .objectStore("offline-cache")
          .get("REACT_QUERY_OFFLINE_CACHE");
        reading.addEventListener("success", () => {
          resolve(typeof reading.result === "string" ? reading.result : "");
        });
        reading.addEventListener("error", () => {
          reject(new Error("The offline data could not be read."));
        });
      });
      opening.addEventListener("error", () => {
        reject(new Error("The offline database could not be opened."));
      });
    });
  });
}

function storedQueriesIn(stored: unknown): unknown[] {
  if (typeof stored !== "object" || stored === null || !("clientState" in stored)) {
    return [];
  }
  const { clientState } = stored;
  return typeof clientState === "object" &&
    clientState !== null &&
    "queries" in clientState &&
    Array.isArray(clientState.queries)
    ? clientState.queries
    : [];
}

export async function storedQuery(page: Page, queryKey: readonly string[]): Promise<string> {
  const hash = `"queryHash":${JSON.stringify(JSON.stringify(queryKey))}`;
  const queries = storedQueriesIn(JSON.parse((await offlineData(page)) || "null")).map((query) =>
    JSON.stringify(query),
  );
  return queries.find((query) => query.includes(hash)) ?? "";
}

export function cachedPhotoStatus(page: Page, address: string) {
  return page.evaluate(
    async (photo) => (await (await caches.open("bottle-photos")).match(photo, { ignoreVary: true }))?.status,
    address,
  );
}
