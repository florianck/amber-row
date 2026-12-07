import type { Browser, Page } from "@playwright/test";
import { password } from "./onboarding";
import { expect } from "./test";

export function idIn(page: Page): string {
  return new URL(page.url()).pathname.split("/").at(-1) ?? "";
}

export async function keepTheRecoveryCode(page: Page) {
  await expect(page.getByRole("heading", { name: "Dein Wiederherstellungscode" })).toBeVisible();
  await page.getByRole("checkbox", { name: "Ich habe den Code sicher aufbewahrt." }).click();
  await page.getByRole("button", { name: "Weiter" }).click();
}

export async function openSettingsOf(page: Page, name: string) {
  await page.getByRole("button", { name, exact: true }).click();
  await page
    .getByRole("dialog", { name: "Barschränke" })
    .getByRole("link", { name: `Einstellungen von „${name}“` })
    .click();
  await expect(page.getByRole("heading", { level: 1, name: `Barschrank „${name}“` })).toBeVisible();
}

export function membersOn(page: Page) {
  return page.getByRole("region", { name: "Mitglieder" }).getByRole("list").first().getByRole("listitem");
}

export async function createACabinetInvitation(page: Page): Promise<string> {
  await page.getByRole("button", { name: "Einladungslink erstellen" }).click();
  await expect(page.getByRole("heading", { name: "Dein Einladungslink" })).toBeVisible();
  return (await page.getByText(/\/join\?invitation=/u).textContent()) ?? "";
}

export async function openTheAccountPage(page: Page) {
  await page.getByRole("link", { name: "Konto", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Konto löschen" })).toBeVisible();
}

export async function newOwnerInvitedBy(page: Page, browser: Browser, username: string): Promise<Page> {
  const back = page.url();
  await openTheAccountPage(page);
  await page.getByRole("button", { name: "Einladung erstellen" }).click();
  const link = (await page.getByText(/\/sign-up\?invitation=/u).textContent()) ?? "";
  await page.goto(back);
  const friend = await (await browser.newContext()).newPage();
  await friend.goto(link);
  await friend.getByLabel("Benutzername").fill(username);
  await friend.getByLabel("Passwort", { exact: true }).fill(password);
  await friend.getByRole("button", { name: "Konto erstellen" }).click();
  await keepTheRecoveryCode(friend);
  await expect(friend.getByRole("heading", { name: "Lege deinen ersten Barschrank an" })).toBeVisible();
  return friend;
}

export async function joinZuhause(page: Page, link: string) {
  const cabinet = "Zuhause";
  await page.goto(link);
  await expect(page.getByText(`florian lädt dich in den Barschrank „${cabinet}“ ein`)).toBeVisible();
  await page.getByRole("button", { name: "Beitreten" }).click();
  await expect(page.getByRole("heading", { level: 1, name: cabinet, exact: true })).toBeVisible();
}
