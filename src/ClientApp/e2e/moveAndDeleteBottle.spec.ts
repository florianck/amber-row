import type { Page } from "@playwright/test";
import { addABottleByHand } from "./bottles";
import { removeEveryOwner } from "./database";
import { createTheFirstCabinet, registerTheFirstOwner } from "./onboarding";
import { expect, test } from "./test";

test.beforeEach(async () => {
  await removeEveryOwner();
});

async function createAnotherCabinet(page: Page, current: string, name: string) {
  await page.getByRole("button", { name: current }).click();
  await page.getByRole("dialog", { name: "Barschränke" }).getByRole("link", { name: "Neuer Barschrank" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Neuer Barschrank" })).toBeVisible();
  await page.getByLabel("Name").fill(name);
  await page.getByRole("button", { name: "Anlegen" }).click();
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
}

async function switchToCabinet(page: Page, current: string, name: string) {
  await page.getByRole("button", { name: current }).click();
  await page.getByRole("dialog", { name: "Barschränke" }).getByRole("link", { name }).click();
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
}

async function openTheEditPage(page: Page, name: string) {
  await page.getByRole("link", { name: new RegExp(name, "u") }).click();
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
  await page.getByRole("link", { name: "Bearbeiten" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Bearbeiten" })).toBeVisible();
}

test("an Owner moves a Bottle from home to the office", async ({ page }) => {
  await registerTheFirstOwner(page);
  await createTheFirstCabinet(page, "Zuhause");
  await createAnotherCabinet(page, "Zuhause", "Büro");
  await switchToCabinet(page, "Büro", "Zuhause");
  await addABottleByHand(page, "Metaxa 12 Stars", "Brandy & Cognac");
  await addABottleByHand(page, "Talisker 10", "Whisky");
  await switchToCabinet(page, "Zuhause", "Büro");
  await expect(page.getByText("Noch keine Flaschen")).toBeVisible();
  await switchToCabinet(page, "Büro", "Zuhause");

  await openTheEditPage(page, "Metaxa 12 Stars");
  const cabinet = page.getByRole("combobox", { name: "Barschrank" });
  await expect(cabinet).toHaveValue(/.+/u);
  await expect(cabinet.getByRole("option")).toHaveText(["Büro", "Zuhause"]);
  await cabinet.selectOption({ label: "Büro" });
  await page.getByRole("button", { name: "Speichern" }).click();

  await expect(page.getByRole("dialog", { name: "Gespeichert" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 1, name: "Metaxa 12 Stars" })).toBeVisible();
  await page.getByRole("link", { name: "Zurück zum Barschrank" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Büro" })).toBeVisible();
  await expect(page.getByRole("link", { name: /Metaxa 12 Stars/u })).toBeVisible();
  await expect(page.getByText("1 Flasche auf der Karte")).toBeVisible();
  await switchToCabinet(page, "Büro", "Zuhause");
  await expect(page.getByRole("link", { name: /Talisker 10/u })).toBeVisible();
  await expect(page.getByRole("link", { name: /Metaxa 12 Stars/u })).toHaveCount(0);
});

test("an Owner deletes a Bottle added by mistake after confirming", async ({ page }) => {
  await registerTheFirstOwner(page);
  await createTheFirstCabinet(page, "Zuhause");
  await addABottleByHand(page, "Metaxa 12 Stars", "Brandy & Cognac");
  await addABottleByHand(page, "Metaxa 12 Starz", "Brandy & Cognac");
  await openTheEditPage(page, "Metaxa 12 Starz");

  await page.getByRole("button", { name: "Flasche löschen" }).click();
  const confirmation = page.getByRole("dialog", { name: "Flasche löschen?" });
  await expect(confirmation).toContainText("„Metaxa 12 Starz“ verschwindet endgültig aus deinem Barschrank.");
  await confirmation.getByRole("button", { name: "Abbrechen" }).click();
  await expect(confirmation).toBeHidden();
  await page.getByRole("button", { name: "Flasche löschen" }).click();
  await confirmation.getByRole("button", { name: "Endgültig löschen" }).click();

  await expect(page.getByRole("dialog", { name: "Flasche gelöscht" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 1, name: "Zuhause" })).toBeVisible();
  await expect(page.getByText("1 Flasche auf der Karte")).toBeVisible();
  await expect(page.getByRole("link", { name: /Metaxa 12 Starz/u })).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("link", { name: /Metaxa 12 Stars/u })).toBeVisible();
  await expect(page.getByRole("link", { name: /Metaxa 12 Starz/u })).toHaveCount(0);
});
