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

async function theFirstOwnerOnTheirAccountPage(page: Page) {
  await page.goto("/sign-up");
  await page.getByLabel("Einrichtungscode").fill(bootstrapCode);
  await page.getByLabel("Benutzername").fill("florian");
  await page.getByLabel("Passwort", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Konto erstellen" }).click();
  await keepTheRecoveryCode(page);
  await page.getByRole("link", { name: "Konto", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Einladungen" })).toBeVisible();
}

async function createAnInvitationLink(page: Page): Promise<string> {
  await page.getByRole("button", { name: "Einladung erstellen" }).click();
  await expect(page.getByRole("heading", { name: "Dein Einladungslink" })).toBeVisible();
  return (await page.getByText(/\/sign-up\?invitation=/u).textContent()) ?? "";
}

async function registerThroughTheLink(browser: Browser, link: string, username: string) {
  const friend = await (await browser.newContext()).newPage();
  await friend.goto(link);
  await expect(friend.getByText("Du bist eingeladen")).toBeVisible();
  await expect(friend.getByLabel("Einrichtungscode")).toHaveCount(0);
  await friend.getByLabel("Benutzername").fill(username);
  await friend.getByLabel("Passwort", { exact: true }).fill(password);
  await friend.getByRole("button", { name: "Konto erstellen" }).click();
  return friend;
}

test("an Owner invites a friend, who registers through the link and then shows as its accepter", async ({
  page,
  browser,
}) => {
  await theFirstOwnerOnTheirAccountPage(page);
  await expect(page.getByText("Noch keine Einladungen.")).toBeVisible();

  const link = await createAnInvitationLink(page);
  await expect(page.getByText("Offene Einladung", { exact: true })).toBeVisible();

  const friend = await registerThroughTheLink(browser, link, "niko");
  await keepTheRecoveryCode(friend);
  await expect(friend.getByRole("heading", { name: "Lege deinen ersten Barschrank an" })).toBeVisible();

  await page.reload();
  await expect(page.getByRole("listitem")).toHaveText(/niko.*hat die Einladung angenommen/u);
  await expect(page.getByRole("button", { name: "Zurückziehen" })).toHaveCount(0);
});

test("a withdrawn Invitation leaves the list and its link registers nobody", async ({ page, browser }) => {
  await theFirstOwnerOnTheirAccountPage(page);
  const link = await createAnInvitationLink(page);

  await page.getByRole("button", { name: "Zurückziehen" }).click();
  await expect(page.getByText("Noch keine Einladungen.")).toBeVisible();

  const friend = await registerThroughTheLink(browser, link, "niko");
  await expect(friend.getByRole("alert")).toHaveText(
    "Diese Einladung wurde zurückgezogen. Bitte frag nach einer neuen.",
  );
});

test("a fourth open Invitation is refused", async ({ page }) => {
  await theFirstOwnerOnTheirAccountPage(page);
  for (const _ of [1, 2, 3]) {
    await createAnInvitationLink(page);
  }

  await page.getByRole("button", { name: "Einladung erstellen" }).click();

  await expect(page.getByRole("alert")).toHaveText(
    "Du hast schon 3 offene Einladungen. Zieh eine zurück, um eine neue zu erstellen.",
  );
  await expect(page.getByText("Offene Einladung", { exact: true })).toHaveCount(3);
});
