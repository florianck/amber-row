import type { Page } from "@playwright/test";
import { expect } from "./test";

export async function chooseSpiritCategory(page: Page, category: string) {
  await page.getByRole("button", { name: /^Spirituosenart/u }).click();
  await page.getByRole("dialog", { name: "Spirituosenart" }).getByRole("button", { name: category }).click();
  await expect(page.getByRole("dialog", { name: "Spirituosenart" })).toHaveCount(0);
}

export async function addABottleByHand(page: Page, name: string, category: string): Promise<string> {
  await page
    .getByRole("navigation", { name: "Barschrank" })
    .getByRole("button", { name: "Flasche hinzufügen" })
    .click();
  await page
    .getByRole("dialog", { name: "Flasche hinzufügen" })
    .getByRole("link", { name: /Ohne Foto/u })
    .click();
  await page.getByRole("textbox", { name: "Name", exact: true }).fill(name);
  await chooseSpiritCategory(page, category);
  await page.getByRole("button", { name: "Speichern" }).click();
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
  const id = new URL(page.url()).pathname.split("/").at(-1) ?? "";
  await page.getByRole("link", { name: "Zurück zum Barschrank" }).click();
  await expect(page.getByRole("link", { name: new RegExp(name, "u") }).first()).toBeVisible();
  return id;
}

export async function addABottleThroughTheApi(page: Page, cabinetId: string, bottle: object): Promise<string> {
  const location = await page.evaluate(
    async ({ cabinet, body }) => {
      const response = await fetch(`/api/cabinets/${cabinet}/bottles`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body,
      });
      return response.ok ? response.headers.get("Location") : null;
    },
    { cabinet: cabinetId, body: JSON.stringify(bottle) },
  );
  expect(location).not.toBeNull();
  return location?.split("/").at(-1) ?? "";
}
