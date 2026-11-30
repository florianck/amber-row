import type { Page } from "@playwright/test";
import { removeEveryOwner } from "./database";
import { expect, test } from "./test";

const bootstrapCode = process.env.AUTH_BOOTSTRAP_CODE ?? "local-bootstrap-code";
const forgottenPassword = "correct horse battery staple";
const newPassword = "amber light on a quiet evening";
const recoveryCodePattern = /^[0-9A-Z]{5}(-[0-9A-Z]{5}){3}$/u;

test.beforeEach(async () => {
  await removeEveryOwner();
});

async function registerAndSignOut(page: Page): Promise<string> {
  await page.goto("/sign-up");
  await page.getByLabel("Einrichtungscode").fill(bootstrapCode);
  await page.getByLabel("Benutzername").fill("florian");
  await page.getByLabel("Passwort", { exact: true }).fill(forgottenPassword);
  await page.getByRole("button", { name: "Konto erstellen" }).click();
  const recoveryCode = await page.getByText(recoveryCodePattern).textContent();
  await page.context().clearCookies();
  return recoveryCode ?? "";
}

interface PasswordReset {
  recoveryCode: string;
  password: string;
  username?: string;
}

async function resetThePassword(page: Page, { recoveryCode, password, username = "florian" }: PasswordReset) {
  await expect(page.getByRole("heading", { level: 1, name: "Passwort zurücksetzen" })).toBeVisible();
  await page.getByLabel("Benutzername").fill(username);
  await page.getByLabel("Wiederherstellungscode").fill(recoveryCode);
  await page.getByLabel("Neues Passwort", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Passwort zurücksetzen" }).click();
}

test("an Owner who forgot their password resets it with the recovery code, keeps the new code and signs in", async ({
  page,
}) => {
  const recoveryCode = await registerAndSignOut(page);

  await page.goto("/");
  await page.getByRole("link", { name: "Anmelden" }).click();
  await page.getByRole("link", { name: "Zurücksetzen" }).click();
  await resetThePassword(page, { recoveryCode, password: newPassword });

  await expect(page.getByRole("heading", { name: "Dein neuer Wiederherstellungscode" })).toBeVisible();
  const newRecoveryCode = page.getByText(recoveryCodePattern);
  await expect(newRecoveryCode).toBeVisible();
  await expect(newRecoveryCode).not.toHaveText(recoveryCode);
  await page.getByRole("checkbox", { name: "Ich habe den Code sicher aufbewahrt." }).click();
  await page.getByRole("button", { name: "Weiter zur Anmeldung" }).click();

  await expect(page.getByRole("heading", { level: 1, name: "Anmelden" })).toBeVisible();
  await page.getByLabel("Benutzername").fill("florian");
  await page.getByLabel("Passwort", { exact: true }).fill(newPassword);
  await page.getByRole("button", { name: "Anmelden" }).click();

  await expect(page.getByRole("heading", { name: "Lege deinen ersten Barschrank an" })).toBeVisible();
});

test("a used recovery code resets nothing and the refusal does not say whether the username exists", async ({
  page,
}) => {
  const recoveryCode = await registerAndSignOut(page);
  await page.goto("/password-reset");
  await resetThePassword(page, { recoveryCode, password: newPassword });
  await expect(page.getByRole("heading", { name: "Dein neuer Wiederherstellungscode" })).toBeVisible();

  await page.goto("/password-reset");
  await resetThePassword(page, { recoveryCode, password: "yet another long password" });

  await expect(page.getByRole("alert")).toHaveText("Benutzername oder Wiederherstellungscode stimmt nicht.");

  await page.goto("/password-reset");
  await resetThePassword(page, { recoveryCode, password: "yet another long password", username: "niko" });
  await expect(page.getByRole("alert")).toHaveText("Benutzername oder Wiederherstellungscode stimmt nicht.");
});
