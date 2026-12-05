import type { Page } from "@playwright/test";
import { addABottleByHand } from "./bottles";
import { removeEveryOwner } from "./database";
import { createTheFirstCabinet, registerTheFirstOwner } from "./onboarding";
import { expect, test } from "./test";

test.beforeEach(async () => {
  await removeEveryOwner();
});

async function hide(page: Page, name: string) {
  await page.getByRole("link", { name: new RegExp(name, "u") }).click();
  await page.getByRole("link", { name: "Bearbeiten" }).click();
  await page.getByRole("switch", { name: "Auf der Karte zeigen" }).click();
  await page.getByRole("button", { name: "Speichern" }).click();
  await expect(page.getByRole("dialog", { name: "Gespeichert" })).toBeVisible();
  await page.getByRole("link", { name: "Zurück zum Barschrank" }).click();
}

async function openTheKarteTab(page: Page) {
  await page.getByRole("navigation", { name: "Barschrank" }).getByRole("link", { name: "Karte" }).click();
  await expect(page.getByText("So sehen deine Gäste Zuhause.")).toBeVisible();
}

test("an Owner shows the Menu: a Guest sees exactly the Bottles on it and opens one", async ({ page, browser }) => {
  await registerTheFirstOwner(page);
  await createTheFirstCabinet(page, "Zuhause");
  await addABottleByHand(page, "Metaxa 12 Stars", "Brandy & Cognac");
  await addABottleByHand(page, "Talisker 10", "Whisky");
  await addABottleByHand(page, "Port Ellen 1979", "Whisky");
  await hide(page, "Port Ellen 1979");

  await openTheKarteTab(page);
  await expect(page.getByRole("img", { name: "QR-Code der Karte von Zuhause" })).toBeVisible();
  const address = (await page.getByText(/\/menu\//u).textContent()) ?? "";
  expect(new URL(address).pathname).toMatch(/^\/menu\/[0-9a-f-]{36}$/u);

  await page.getByRole("link", { name: /Als Gast ansehen/u }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Zuhause" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 2 })).toHaveText(["Whisky", "Brandy & Cognac"]);
  await expect(page.getByRole("link", { name: /Talisker 10/u })).toBeVisible();
  await expect(page.getByText("Port Ellen 1979")).toHaveCount(0);
  await expect(page.getByRole("navigation", { name: "Barschrank" })).toHaveCount(0);

  const guest = await browser.newPage({ baseURL: new URL(address).origin });
  await guest.goto(new URL(address).pathname);
  await expect(guest.getByRole("heading", { level: 1, name: "Zuhause" })).toBeVisible();
  await guest.getByRole("link", { name: "Whisky", exact: true }).click();
  await expect(guest.getByRole("heading", { level: 2 })).toHaveText(["Whisky"]);
  await guest.getByRole("link", { name: /Talisker 10/u }).click();
  await expect(guest.getByRole("heading", { level: 1, name: "Talisker 10" })).toBeVisible();
  await expect(guest.getByText("Whisky", { exact: true })).toBeVisible();
  await expect(guest.getByRole("link", { name: "Bearbeiten" })).toHaveCount(0);
  await expect(guest.getByText("Nur für dich")).toHaveCount(0);
  await guest.getByRole("link", { name: "Zurück zur Karte" }).click();
  await expect(guest.getByRole("heading", { level: 1, name: "Zuhause" })).toBeVisible();
  await guest.close();
});

test("an Owner previewing the Menu as a Guest goes back to the Cabinet, even after a reload", async ({
  page,
  browser,
}) => {
  await registerTheFirstOwner(page);
  await createTheFirstCabinet(page, "Zuhause");
  await addABottleByHand(page, "Talisker 10", "Whisky");
  await openTheKarteTab(page);
  const address = (await page.getByText(/\/menu\//u).textContent()) ?? "";

  await page.getByRole("link", { name: /Als Gast ansehen/u }).click();
  const back = page
    .getByRole("navigation", { name: "Gastansicht" })
    .getByRole("link", { name: "Zurück zum Barschrank" });
  await expect(back).toBeVisible();
  const box = await back.boundingBox();
  expect(box?.width).toBeGreaterThanOrEqual(44);
  expect(box?.height).toBeGreaterThanOrEqual(44);
  await page.getByRole("link", { name: "Whisky", exact: true }).click();
  await page.getByRole("link", { name: /Talisker 10/u }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Talisker 10" })).toBeVisible();
  await page.reload();
  await back.click();

  await expect(page.getByText("So sehen deine Gäste Zuhause.")).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Barschrank" })).toBeVisible();

  const guest = await browser.newPage({ baseURL: new URL(address).origin });
  await guest.goto(new URL(address).pathname);
  await expect(guest.getByRole("heading", { level: 1, name: "Zuhause" })).toBeVisible();
  await expect(guest.getByRole("navigation", { name: "Gastansicht" })).toHaveCount(0);
  await expect(guest.getByRole("link", { name: "Zurück zum Barschrank" })).toHaveCount(0);
  await guest.close();
});

test("an unknown Menu is plainly not found", async ({ page }) => {
  await page.goto("/menu/3f6c1d2e-8b4a-4c9e-9e44-1a2b3c4d5e6f");

  await expect(page.getByRole("heading", { level: 1, name: "Diese Karte gibt es nicht" })).toBeVisible();
  await expect(page.getByRole("link")).toHaveCount(0);
});

test("the Owner copies the Menu link", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await registerTheFirstOwner(page);
  await createTheFirstCabinet(page, "Zuhause");

  await openTheKarteTab(page);
  await page.getByRole("button", { name: /Link kopieren/u }).click();

  await expect(page.getByRole("button", { name: /Link kopiert/u })).toBeVisible();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(new URL(copied).pathname).toMatch(/^\/menu\/[0-9a-f-]{36}$/u);
});
