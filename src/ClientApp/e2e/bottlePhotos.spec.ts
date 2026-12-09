import type { Locator, Page } from "@playwright/test";
import { lastClaudeRequest, resetClaude } from "./anthropicStub";
import { untilAutofillHasFilledTheForm } from "./autofill";
import { chooseSpiritCategory } from "./bottles";
import { removeEveryOwner } from "./database";
import { createTheFirstCabinet, registerTheFirstOwner } from "./onboarding";
import { expect, test } from "./test";

const longestSide = 2000;
const aboutOneMegabyte = 1_000_000;

test.beforeEach(async () => {
  await removeEveryOwner();
  await resetClaude();
});

async function openANewCabinet(page: Page) {
  await registerTheFirstOwner(page);
  await createTheFirstCabinet(page, "Zuhause");
  await expect(page.getByRole("heading", { name: "Noch keine Flaschen" })).toBeVisible();
}

async function openTheAddSheet(page: Page) {
  await page
    .getByRole("navigation", { name: "Barschrank" })
    .getByRole("button", { name: "Flasche hinzufügen" })
    .click();
  return page.getByRole("dialog", { name: "Flasche hinzufügen" });
}

// A large, detailed photo like a phone camera takes: 3,000 × 4,000 px of noise that JPEG cannot squeeze much.
async function aPhoneSizedPhoto(page: Page) {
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

async function chooseFromTheLibrary(page: Page, open: () => Promise<void>, file: Parameters<Page["setInputFiles"]>[1]) {
  const chooser = page.waitForEvent("filechooser");
  await open();
  await (await chooser).setFiles(file);
}

async function saveTheBottle(page: Page, name: string, category: string) {
  await untilAutofillHasFilledTheForm(page);
  await page.getByRole("textbox", { name: "Name", exact: true }).fill(name);
  await chooseSpiritCategory(page, category);
  await expect(page.getByText("Foto wird hochgeladen …")).toHaveCount(0);
  await page.getByRole("button", { name: "Speichern" }).click();
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
}

async function photoOnThePage(page: Page, name: string, alt = `Foto von ${name}`) {
  const photo = page.getByRole("img", { name: alt });
  await expect(photo).toBeVisible();
  await expect.poll(() => photo.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
  return photo;
}

test("an Owner photographs a Bottle in the camera frame and finds the photo on its page and in the list", async ({
  page,
}) => {
  await openANewCabinet(page);

  await (await openTheAddSheet(page)).getByRole("link", { name: /Foto aufnehmen/u }).click();
  await expect(page.getByText("Die ganze Flasche, Etikett lesbar")).toBeVisible();
  await expect(page.getByText("Eine Flasche pro Foto")).toBeVisible();
  const camera = page.getByLabel("Foto aufnehmen");
  await expect.poll(() => camera.evaluate((video: HTMLVideoElement) => video.videoWidth)).toBeGreaterThan(0);
  await page.getByRole("button", { name: "Auslösen" }).click();
  await page.getByRole("button", { name: "Fertig" }).click();

  await expect(page.getByRole("img", { name: "Dein Foto 1 der Flasche" })).toBeVisible();
  await expect(page.getByText("in Zuhause")).toBeVisible();
  await saveTheBottle(page, "Metaxa 12 Stars", "Brandy & Cognac");

  const photo = await photoOnThePage(page, "Metaxa 12 Stars");
  const address = (await photo.getAttribute("src")) ?? "";
  const stored = await page.request.get(address);
  expect(stored.status()).toBe(200);
  expect(stored.headers()["content-type"]).toBe("image/jpeg");
  expect(stored.headers()["cache-control"]).toBe("public, max-age=31536000, immutable");

  await page.getByRole("link", { name: "Zurück zum Barschrank" }).click();
  const row = page.getByRole("region", { name: "Brandy & Cognac" }).getByRole("link", { name: /Metaxa 12 Stars/u });
  await expect(row.locator("img")).toHaveAttribute("src", address);
});

test("an Owner photographs front and back, stars the back, and Autofill reads both in one call before the Bottle is saved with the back in the list", async ({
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

  await expect(page.getByRole("img", { name: "Dein Foto 1 der Flasche" })).toBeVisible();
  await expect(page.getByRole("img", { name: "Dein Foto 2 der Flasche" })).toBeVisible();
  await untilAutofillHasFilledTheForm(page);
  expect(await lastClaudeRequest()).toMatchObject({
    body: { messages: [{ content: [{ type: "image" }, { type: "image" }, { type: "text" }] }] },
  });
  await page.getByRole("button", { name: "Foto 2 als Hauptfoto" }).click();
  await expect(page.getByRole("button", { name: "Foto 2 als Hauptfoto" })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("textbox", { name: "Name", exact: true }).fill("Lagavulin 16");
  await page.getByRole("button", { name: "Speichern" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Lagavulin 16" })).toBeVisible();

  const back =
    (await (await photoOnThePage(page, "Lagavulin 16", "Foto 1 von Lagavulin 16")).getAttribute("src")) ?? "";
  await page.getByRole("link", { name: "Bearbeiten" }).click();
  await expect(page.getByRole("img", { name: "Foto 1 von Lagavulin 16" })).toHaveAttribute("src", back);
  await expect(page.getByRole("img", { name: "Foto 2 von Lagavulin 16" })).toBeVisible();
  await page.getByRole("link", { name: "Abbrechen, zurück zur Flasche" }).click();
  await page.getByRole("link", { name: "Zurück zum Barschrank" }).click();
  const row = page.getByRole("region", { name: "Whisky" }).getByRole("link", { name: /Lagavulin 16/u });
  await expect(row.locator("img")).toHaveAttribute("src", back);
});

test("a large photo from the library is downscaled to at most 2,000 px and about 1 MB before upload", async ({
  page,
}) => {
  await openANewCabinet(page);
  const fixture = await aPhoneSizedPhoto(page);
  expect(fixture.buffer.length).toBeGreaterThan(2 * aboutOneMegabyte);

  const sheet = await openTheAddSheet(page);
  await chooseFromTheLibrary(page, () => sheet.getByRole("button", { name: /Aus Fotos wählen/u }).click(), fixture);
  await expect(page.getByRole("img", { name: "Dein Foto 1 der Flasche" })).toBeVisible();
  await saveTheBottle(page, "Lagavulin 16", "Whisky");

  const photo = await photoOnThePage(page, "Lagavulin 16");
  const size = await photo.evaluate((image: HTMLImageElement) => [image.naturalWidth, image.naturalHeight]);
  expect(size).toEqual([1500, longestSide]);
  const stored = await page.request.get((await photo.getAttribute("src")) ?? "");
  expect((await stored.body()).length).toBeLessThanOrEqual(aboutOneMegabyte);
});

test("a file that is no photo is refused with a clear German message", async ({ page }) => {
  await openANewCabinet(page);

  const sheet = await openTheAddSheet(page);
  await chooseFromTheLibrary(page, () => sheet.getByRole("button", { name: /Aus Fotos wählen/u }).click(), {
    name: "etikett.txt",
    mimeType: "image/jpeg",
    buffer: Buffer.from("Metaxa 12 Stars, 40 % vol."),
  });

  await expect(page.getByRole("alert")).toHaveText(
    "Diese Datei ist kein Foto im Format JPEG, PNG oder WebP. Wähle bitte ein anderes Bild.",
  );
  await expect(page.getByRole("button", { name: "Foto 1 entfernen" })).toBeVisible();
});

test("an Owner adds a second photo on the edit page, stars it for the Cabinet list, and removing it gives the star back", async ({
  page,
}) => {
  await openANewCabinet(page);
  const sheet = await openTheAddSheet(page);
  await chooseFromTheLibrary(
    page,
    () => sheet.getByRole("button", { name: /Aus Fotos wählen/u }).click(),
    await aPhoneSizedPhoto(page),
  );
  await saveTheBottle(page, "Monkey 47", "Gin");
  const front = (await (await photoOnThePage(page, "Monkey 47")).getAttribute("src")) ?? "";

  await page.getByRole("link", { name: "Bearbeiten" }).click();
  await chooseFromTheLibrary(
    page,
    () => page.getByRole("button", { name: "Foto hinzufügen" }).click(),
    await aPhoneSizedPhoto(page),
  );
  const second = page.getByRole("img", { name: "Foto 2 von Monkey 47" });
  await expect(second).toBeVisible();
  const back = (await second.getAttribute("src")) ?? "";
  expect(back).toMatch(/\/[0-9a-f]{32}$/u);
  await page.getByRole("button", { name: "Foto 2 als Hauptfoto" }).click();
  await expect(page.getByRole("button", { name: "Foto 1 als Hauptfoto" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("img", { name: "Foto 1 von Monkey 47" })).toHaveAttribute("src", back);

  await page.getByRole("link", { name: "Abbrechen, zurück zur Flasche" }).click();
  await expect(await photoOnThePage(page, "Monkey 47", "Foto 1 von Monkey 47")).toHaveAttribute("src", back);
  await page.getByRole("link", { name: "Zurück zum Barschrank" }).click();
  const row = page.getByRole("region", { name: "Gin" }).getByRole("link", { name: /Monkey 47/u });
  await expect(row.locator("img")).toHaveAttribute("src", back);

  await row.click();
  await page.getByRole("link", { name: "Bearbeiten" }).click();
  await page.getByRole("button", { name: "Foto 1 entfernen" }).click();
  await expect(page.getByRole("img", { name: "Foto 2 von Monkey 47" })).toHaveCount(0);
  await expect(page.getByRole("img", { name: "Foto 1 von Monkey 47" })).toHaveAttribute("src", front);
  await expect(page.getByRole("button", { name: "Foto 1 als Hauptfoto" })).toHaveAttribute("aria-pressed", "true");
});

async function swipeToTheNextPhoto(page: Page, gallery: Locator) {
  const box = await gallery.boundingBox();
  if (box === null) {
    throw new Error("The gallery is not on the screen.");
  }
  const browser = await page.context().newCDPSession(page);
  await browser.send("Input.synthesizeScrollGesture", {
    x: Math.round(box.x + box.width / 2),
    y: Math.round(box.y + box.height / 2),
    xDistance: -Math.round(box.width * 0.6),
    yDistance: 0,
  });
  await browser.detach();
}

test("a Guest swipes from the Main Photo to the second photo, and a Bottle with one photo shows no gallery", async ({
  page,
}) => {
  await openANewCabinet(page);
  await chooseFromTheLibrary(
    page,
    () => openTheAddSheet(page).then((sheet) => sheet.getByRole("button", { name: /Aus Fotos wählen/u }).click()),
    await aPhoneSizedPhoto(page),
  );
  await saveTheBottle(page, "Metaxa 12 Stars", "Brandy & Cognac");
  await page.getByRole("link", { name: "Zurück zum Barschrank" }).click();
  await chooseFromTheLibrary(
    page,
    () => openTheAddSheet(page).then((sheet) => sheet.getByRole("button", { name: /Aus Fotos wählen/u }).click()),
    await aPhoneSizedPhoto(page),
  );
  await saveTheBottle(page, "Monkey 47", "Gin");
  const front = (await (await photoOnThePage(page, "Monkey 47")).getAttribute("src")) ?? "";
  await page.getByRole("link", { name: "Bearbeiten" }).click();
  await chooseFromTheLibrary(
    page,
    () => page.getByRole("button", { name: "Foto hinzufügen" }).click(),
    await aPhoneSizedPhoto(page),
  );
  const back = (await page.getByRole("img", { name: "Foto 2 von Monkey 47" }).getAttribute("src")) ?? "";
  await page.getByRole("link", { name: "Abbrechen, zurück zur Flasche" }).click();
  await expect(page.getByRole("tab", { name: "Foto 1 von 2" })).toHaveAttribute("aria-selected", "true");
  await page.getByRole("link", { name: "Zurück zum Barschrank" }).click();
  await page.getByRole("navigation", { name: "Barschrank" }).getByRole("link", { name: "Karte" }).click();
  await page.getByRole("link", { name: /Als Gast ansehen/u }).click();

  await page.getByRole("link", { name: /Metaxa 12 Stars/u }).click();
  await photoOnThePage(page, "Metaxa 12 Stars");
  await expect(page.getByRole("tab")).toHaveCount(0);
  await page.getByRole("link", { name: "Zurück zur Karte" }).click();
  await page.getByRole("link", { name: /Monkey 47/u }).click();
  const gallery = page.getByRole("region", { name: "Fotos von Monkey 47" });
  await expect(gallery.getByRole("img", { name: "Foto 1 von Monkey 47" })).toHaveAttribute("src", front);
  await expect(gallery.getByRole("img", { name: "Foto 1 von Monkey 47" })).toBeInViewport({ ratio: 0.9 });
  await expect(gallery.getByRole("tab", { name: "Foto 1 von 2" })).toHaveAttribute("aria-selected", "true");

  await swipeToTheNextPhoto(page, gallery);

  await expect(gallery.getByRole("tab", { name: "Foto 2 von 2" })).toHaveAttribute("aria-selected", "true");
  const second = gallery.getByRole("img", { name: "Foto 2 von Monkey 47" });
  await expect(second).toHaveAttribute("src", back);
  await expect(second).toBeInViewport({ ratio: 0.9 });
  await expect(second).toHaveAttribute("crossorigin", "anonymous");
});
