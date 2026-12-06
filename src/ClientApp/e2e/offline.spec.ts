import type { BrowserContext, Page } from "@playwright/test";
import { untilAutofillHasFilledTheForm } from "./autofill";
import { addABottleThroughTheApi, chooseSpiritCategory } from "./bottles";
import { removeEveryOwner } from "./database";
import { createTheFirstCabinet, registerTheFirstOwner } from "./onboarding";
import { expect, test } from "./test";

const needsConnection = "Nur mit Verbindung möglich";

test.beforeEach(async () => {
  await removeEveryOwner();
});

async function untilTheServiceWorkerControlsThePage(page: Page) {
  await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true);
}

async function aBottlePhoto(page: Page) {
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

async function addABottleWithAPhoto(page: Page, name: string) {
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
  await chooseSpiritCategory(page, "Brandy & Cognac");
  await expect(page.getByText("Foto wird hochgeladen …")).toHaveCount(0);
  await page.getByRole("button", { name: "Speichern" }).click();
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
}

async function photoShown(page: Page, name: string) {
  const photo = page.getByRole("img", { name: `Foto von ${name}` });
  await expect(photo).toBeVisible();
  await expect.poll(() => photo.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
}

function offlineData(page: Page) {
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

async function storedQuery(page: Page, queryKey: readonly string[]): Promise<string> {
  const hash = `"queryHash":${JSON.stringify(JSON.stringify(queryKey))}`;
  const queries = storedQueriesIn(JSON.parse((await offlineData(page)) || "null")).map((query) =>
    JSON.stringify(query),
  );
  return queries.find((query) => query.includes(hash)) ?? "";
}

function cachedPhotoStatus(page: Page, address: string) {
  return page.evaluate(
    async (photo) => (await (await caches.open("bottle-photos")).match(photo, { ignoreVary: true }))?.status,
    address,
  );
}

function cachedAddresses(page: Page) {
  return page.evaluate(async () => {
    const addresses: string[] = [];
    for (const name of await caches.keys()) {
      const cache = await caches.open(name);
      addresses.push(...(await cache.keys()).map((request) => `${name} ${request.url}`));
    }
    return addresses;
  });
}

async function goOffline(context: BrowserContext, page: Page) {
  await context.setOffline(true);
  await page.reload();
}

test("offline, the Owner reads the Cabinet and Bottle they loaded, photo included, and cannot change anything", async ({
  page,
  context,
}) => {
  await page.goto("/");
  await untilTheServiceWorkerControlsThePage(page);
  await registerTheFirstOwner(page);
  await createTheFirstCabinet(page, "Zuhause");
  const cabinetId = new URL(page.url()).pathname.split("/").at(-1) ?? "";
  await addABottleWithAPhoto(page, "Metaxa 12 Stars");
  await photoShown(page, "Metaxa 12 Stars");
  const photo = (await page.getByRole("img", { name: "Foto von Metaxa 12 Stars" }).getAttribute("src")) ?? "";
  await page.getByRole("link", { name: "Zurück zum Barschrank" }).click();
  await expect(page.getByRole("link", { name: /Metaxa 12 Stars/u })).toBeVisible();
  await expect.poll(() => storedQuery(page, ["bottles", "list", cabinetId])).toContain("Metaxa 12 Stars");
  await expect.poll(() => cachedPhotoStatus(page, photo)).toBe(200);
  expect((await cachedAddresses(page)).filter((cached) => cached.includes("/api/"))).toEqual([]);

  await goOffline(context, page);

  await expect(page.getByText(/^Offline – Stand vom \d\d\.\d\d\.\d{4}, \d\d:\d\d$/u)).toBeVisible();
  await expect(page.getByRole("heading", { level: 1, name: "Zuhause" })).toBeVisible();
  const add = page.getByRole("navigation", { name: "Barschrank" }).getByRole("button", { name: "Flasche hinzufügen" });
  await expect(add).toHaveAttribute("aria-disabled", "true");
  await expect(add).toHaveAccessibleDescription(needsConnection);
  await page.getByRole("link", { name: /Metaxa 12 Stars/u }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Metaxa 12 Stars" })).toBeVisible();
  await photoShown(page, "Metaxa 12 Stars");
  await expect(page.getByRole("button", { name: "Bearbeiten" })).toHaveAccessibleDescription(needsConnection);

  await context.setOffline(false);

  await expect(page.getByText(/^Offline – Stand vom/u)).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Bearbeiten" })).toBeVisible();
});

test("a page never loaded online says it is not available offline", async ({ page, context }) => {
  await page.goto("/");
  await untilTheServiceWorkerControlsThePage(page);
  await registerTheFirstOwner(page);
  await createTheFirstCabinet(page, "Zuhause");
  const cabinetId = new URL(page.url()).pathname.split("/").at(-1) ?? "";
  await expect.poll(() => storedQuery(page, ["cabinets", "list"])).toContain("Zuhause");
  await expect.poll(() => storedQuery(page, ["bottles", "list", cabinetId])).toContain('"status":"success"');

  await goOffline(context, page);
  await expect(page.getByRole("heading", { level: 1, name: "Zuhause" })).toBeVisible();
  await page.goto("/account");

  await expect(page.getByRole("heading", { name: "Offline nicht verfügbar" })).toBeVisible();
});

test("online, a page whose data does not arrive says so in German and loads on a second try", async ({ page }) => {
  await registerTheFirstOwner(page);
  await createTheFirstCabinet(page, "Zuhause");
  const cabinetId = new URL(page.url()).pathname.split("/").at(-1) ?? "";
  const bottleId = await addABottleThroughTheApi(page, cabinetId, {
    name: "Metaxa 12 Stars",
    spiritCategory: "whisky",
  });
  await page.route(`**/api/bottles/${bottleId}`, (route) => route.abort("internetdisconnected"));

  await page.goto(`/bottles/${bottleId}`);

  await expect(page.getByRole("heading", { level: 1, name: "Das hat nicht geklappt" })).toBeVisible();
  await page.unrouteAll();
  await page.getByRole("button", { name: "Erneut versuchen" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Metaxa 12 Stars" })).toBeVisible();
});

test("after signing out, nothing of the Owner can be read offline", async ({ page, context }) => {
  await page.goto("/");
  await untilTheServiceWorkerControlsThePage(page);
  await registerTheFirstOwner(page);
  await createTheFirstCabinet(page, "Zuhause");
  const cabinet = page.url();
  await expect.poll(() => offlineData(page)).toContain("Zuhause");

  await page.getByRole("link", { name: "Konto", exact: true }).click();
  await page.getByRole("button", { name: "Abmelden" }).click();
  await expect(page.getByRole("link", { name: "Anmelden" })).toBeVisible();
  await expect.poll(() => offlineData(page)).not.toContain("Zuhause");
  await context.setOffline(true);
  await page.goto(cabinet);

  await expect(page.getByRole("heading", { name: "Offline nicht verfügbar" })).toBeVisible();
  await expect(page.getByText("Zuhause")).toHaveCount(0);
});

test("the Guest Menu has no offline mode", async ({ page, context }) => {
  await page.goto("/");
  await untilTheServiceWorkerControlsThePage(page);
  await registerTheFirstOwner(page);
  await createTheFirstCabinet(page, "Zuhause");
  await page.getByRole("navigation", { name: "Barschrank" }).getByRole("link", { name: "Karte" }).click();
  await page.getByRole("link", { name: /Als Gast ansehen/u }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Zuhause" })).toBeVisible();
  await expect.poll(() => offlineData(page)).toContain("Zuhause");

  await goOffline(context, page);

  await expect(page.getByRole("heading", { name: "Offline nicht verfügbar" })).toBeVisible();
  await expect(page.getByText(/Offline – Stand vom/u)).toHaveCount(0);
  expect(await offlineData(page)).not.toContain('"menus"');
});
