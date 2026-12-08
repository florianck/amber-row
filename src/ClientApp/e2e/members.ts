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

function createAnInvitation(page: Page): Promise<string> {
  return page.evaluate(async () => {
    const response = await fetch("/api/auth/invitations", { method: "POST" });
    const created: unknown = await response.json();
    return typeof created === "object" && created !== null && "token" in created ? String(created.token) : "";
  });
}

export async function newOwnerInvitedBy(page: Page, browser: Browser, username: string): Promise<Page> {
  const invitationToken = await createAnInvitation(page);
  const friend = await (await browser.newContext()).newPage();
  await friend.goto("/");
  await friend.evaluate(
    async (registration) => {
      await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(registration),
      });
    },
    { invitationToken, username, password },
  );
  await friend.goto("/");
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
