import type { Page } from "@playwright/test";
import { expect } from "./test";

const bootstrapCode = process.env.AUTH_BOOTSTRAP_CODE ?? "local-bootstrap-code";
export const password = "correct horse battery staple";

export async function registerTheFirstOwner(page: Page) {
  await page.goto("/sign-up");
  await page.getByLabel("Einrichtungscode").fill(bootstrapCode);
  await page.getByLabel("Benutzername").fill("florian");
  await page.getByLabel("Passwort", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Konto erstellen" }).click();
  await expect(page.getByRole("heading", { name: "Dein Wiederherstellungscode" })).toBeVisible();
  await page.getByRole("checkbox", { name: "Ich habe den Code sicher aufbewahrt." }).click();
  await page.getByRole("button", { name: "Weiter" }).click();
}

export async function createTheFirstCabinet(page: Page, name: string) {
  await expect(page.getByRole("heading", { name: "Lege deinen ersten Barschrank an" })).toBeVisible();
  await page.getByLabel("Name").fill(name);
  await page.getByRole("button", { name: "Barschrank anlegen" }).click();
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
}
