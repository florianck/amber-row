import type { Page } from "@playwright/test";
import { expect } from "./test";

export async function chooseSpiritCategory(page: Page, category: string) {
  await page.getByRole("button", { name: /^Spirituosenart/u }).click();
  await page.getByRole("dialog", { name: "Spirituosenart" }).getByRole("button", { name: category }).click();
  await expect(page.getByRole("dialog", { name: "Spirituosenart" })).toHaveCount(0);
}

export async function addABottleByHand(page: Page, name: string, category: string) {
  await page
    .getByRole("navigation", { name: "Barschrank" })
    .getByRole("button", { name: "Flasche hinzufügen" })
    .click();
  await page
    .getByRole("dialog", { name: "Flasche hinzufügen" })
    .getByRole("link", { name: /Ohne Foto/u })
    .click();
  await page.getByRole("textbox", { name: "Name" }).fill(name);
  await chooseSpiritCategory(page, category);
  await page.getByRole("button", { name: "Speichern" }).click();
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
  await page.getByRole("link", { name: "Zurück zum Barschrank" }).click();
  await expect(page.getByRole("link", { name: new RegExp(name, "u") }).first()).toBeVisible();
}
