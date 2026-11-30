import type { Browser, Page } from "@playwright/test";
import { removeEveryOwner } from "./database";
import { expect, test } from "./test";

const bootstrapCode = process.env.AUTH_BOOTSTRAP_CODE ?? "local-bootstrap-code";
const password = "correct horse battery staple";

test.beforeEach(async () => {
  await removeEveryOwner();
});

async function keepTheRecoveryCode(page: Page) {
  await expect(page.getByRole("heading", { name: "Dein Wiederherstellungscode" })).toBeVisible();
  await page.getByRole("checkbox", { name: "Ich habe den Code sicher aufbewahrt." }).click();
  await page.getByRole("button", { name: "Weiter" }).click();
}

async function registerTheFirstOwner(page: Page, username: string) {
  await page.goto("/sign-up");
  await page.getByLabel("Einrichtungscode").fill(bootstrapCode);
  await page.getByLabel("Benutzername").fill(username);
  await page.getByLabel("Passwort", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Konto erstellen" }).click();
  await keepTheRecoveryCode(page);
}

async function openTheAccountPage(page: Page) {
  await page.getByRole("link", { name: "Konto", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Konto löschen" })).toBeVisible();
}

async function deleteTheAccount(page: Page, username: string) {
  const confirm = page.getByLabel("Benutzername zur Bestätigung");
  const deleteButton = page.getByRole("button", { name: "Endgültig löschen" });
  await confirm.fill(username.toUpperCase());
  await expect(deleteButton).toHaveAttribute("aria-disabled", "true");
  await confirm.fill(username);
  await deleteButton.click();
}

async function inviteAFriend(page: Page, browser: Browser, username: string) {
  await page.getByRole("button", { name: "Einladung erstellen" }).click();
  await expect(page.getByRole("heading", { name: "Dein Einladungslink" })).toBeVisible();
  const link = (await page.getByText(/\/sign-up\?invitation=/u).textContent()) ?? "";
  const friend = await (await browser.newContext()).newPage();
  await friend.goto(link);
  await expect(friend.getByText("Du bist eingeladen")).toBeVisible();
  await friend.getByLabel("Benutzername").fill(username);
  await friend.getByLabel("Passwort", { exact: true }).fill(password);
  await friend.getByRole("button", { name: "Konto erstellen" }).click();
  await keepTheRecoveryCode(friend);
  return friend;
}

test("an Owner deletes their account after typing their username and lands on the Landing page", async ({ page }) => {
  await registerTheFirstOwner(page, "florian");
  await openTheAccountPage(page);

  await deleteTheAccount(page, "florian");

  await expect(page.getByRole("link", { name: "Konto erstellen" })).toBeVisible();
  await expect(page).toHaveURL(/\/$/u);
  await page.goto("/account");
  await expect(page).toHaveURL(/\/sign-in$/u);

  await page.getByLabel("Benutzername").fill("florian");
  await page.getByLabel("Passwort", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Anmelden" }).click();
  await expect(page.getByRole("alert")).toHaveText("Benutzername oder Passwort stimmt nicht.");
});

test("once the last Owner deleted their account, the bootstrap code registers a first Owner again", async ({
  page,
}) => {
  await registerTheFirstOwner(page, "florian");
  await openTheAccountPage(page);
  await deleteTheAccount(page, "florian");
  await expect(page.getByRole("link", { name: "Konto erstellen" })).toBeVisible();

  await registerTheFirstOwner(page, "anna");

  await expect(page.getByRole("heading", { name: "Lege deinen ersten Barschrank an" })).toBeVisible();
});

test("each side of an Invitation sees 'Gelöschtes Konto' once the other deleted their account", async ({
  page,
  browser,
}) => {
  await registerTheFirstOwner(page, "florian");
  await openTheAccountPage(page);
  const niko = await inviteAFriend(page, browser, "niko");
  await openTheAccountPage(niko);
  await expect(niko.getByText("Eingeladen von florian")).toBeVisible();

  const anna = await inviteAFriend(niko, browser, "anna");
  await openTheAccountPage(anna);
  await expect(anna.getByText("Eingeladen von niko")).toBeVisible();

  await deleteTheAccount(niko, "niko");
  await expect(niko.getByRole("link", { name: "Konto erstellen" })).toBeVisible();

  await page.reload();
  await expect(page.getByRole("listitem")).toHaveText(/Gelöschtes Konto.*hat die Einladung angenommen/u);
  await anna.reload();
  await expect(anna.getByText("Eingeladen von Gelöschtes Konto")).toBeVisible();
});

test("a deleted account is signed out on the Owner's other devices too", async ({ page, browser }) => {
  await registerTheFirstOwner(page, "florian");
  const laptop = await (await browser.newContext()).newPage();
  await laptop.goto("/sign-in");
  await laptop.getByLabel("Benutzername").fill("florian");
  await laptop.getByLabel("Passwort", { exact: true }).fill(password);
  await laptop.getByRole("button", { name: "Anmelden" }).click();
  await expect(laptop.getByRole("heading", { name: "Lege deinen ersten Barschrank an" })).toBeVisible();
  await openTheAccountPage(laptop);

  await openTheAccountPage(page);
  await deleteTheAccount(page, "florian");
  await expect(page.getByRole("link", { name: "Konto erstellen" })).toBeVisible();

  const invitation = laptop.waitForResponse((response) => response.url().endsWith("/api/auth/invitations"));
  await laptop.getByRole("button", { name: "Einladung erstellen" }).click();
  expect((await invitation).status()).toBe(401);
  await laptop.reload();
  await expect(laptop).toHaveURL(/\/sign-in$/u);
});
