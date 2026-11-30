import type { Page } from "@playwright/test";
import { removeEveryOwner } from "./database";
import { expect, test } from "./test";

const bootstrapCode = process.env.AUTH_BOOTSTRAP_CODE ?? "local-bootstrap-code";
const password = "correct horse battery staple";

test.beforeEach(async () => {
  await removeEveryOwner();
});

async function registerWithTheBootstrapCode(page: Page, username: string) {
  await page.getByLabel("Einrichtungscode").fill(bootstrapCode);
  await page.getByLabel("Benutzername").fill(username);
  await page.getByLabel("Passwort", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Konto erstellen" }).click();
}

test("the Operator registers the first Owner, keeps the recovery code, signs out and signs in again", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Konto erstellen" }).click();
  await registerWithTheBootstrapCode(page, "florian");

  await expect(page.getByRole("heading", { name: "Dein Wiederherstellungscode" })).toBeVisible();
  await expect(page.getByText(/^[0-9A-Z]{5}(-[0-9A-Z]{5}){3}$/u)).toBeVisible();
  await page.getByRole("checkbox", { name: "Ich habe den Code sicher aufbewahrt." }).click();
  await page.getByRole("button", { name: "Weiter" }).click();

  await expect(page.getByRole("heading", { name: "Lege deinen ersten Barschrank an" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Lege deinen ersten Barschrank an" })).toBeVisible();
  await page.getByRole("link", { name: "Konto", exact: true }).click();
  await expect(page.getByRole("heading", { name: "florian" })).toBeVisible();
  await page.getByRole("button", { name: "Abmelden" }).click();

  await expect(page.getByRole("heading", { name: "Amber Row" })).toBeVisible();
  await page.getByRole("link", { name: "Anmelden" }).click();
  await page.getByLabel("Benutzername").fill("florian");
  await page.getByLabel("Passwort", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Anmelden" }).click();

  await expect(page.getByRole("heading", { name: "Lege deinen ersten Barschrank an" })).toBeVisible();
});

test("once an Owner exists, the bootstrap code creates no further account", async ({ page }) => {
  await page.goto("/sign-up");
  await registerWithTheBootstrapCode(page, "florian");
  await expect(page.getByRole("heading", { name: "Dein Wiederherstellungscode" })).toBeVisible();
  await page.context().clearCookies();

  await page.goto("/sign-up");
  await registerWithTheBootstrapCode(page, "niko");

  await expect(page.getByRole("alert")).toHaveText(
    "Amber Row ist schon eingerichtet. Ein neues Konto gibt es nur mit einer Einladung.",
  );
});
