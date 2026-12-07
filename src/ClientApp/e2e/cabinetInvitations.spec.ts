import { addABottleByHand } from "./bottles";
import { removeEveryOwner } from "./database";
import {
  createACabinetInvitation,
  joinZuhause,
  keepTheRecoveryCode,
  membersOn,
  newOwnerInvitedBy,
  openSettingsOf,
  openTheAccountPage,
} from "./members";
import { createTheFirstCabinet, password, registerTheFirstOwner } from "./onboarding";
import { expect, test } from "./test";

test.beforeEach(async () => {
  await removeEveryOwner();
});

test("an Owner sees themselves as the only Member of a Cabinet nobody shares", async ({ page }) => {
  await registerTheFirstOwner(page);
  await createTheFirstCabinet(page, "Zuhause");

  await openSettingsOf(page, "Zuhause");

  await expect(membersOn(page)).toHaveText(["florian du"]);
  await expect(page.getByRole("button", { name: "Barschrank verlassen" })).toHaveCount(0);
});

test("a signed-in Owner joins through a Cabinet Invitation, and both Members share the Cabinet", async ({
  page,
  browser,
}) => {
  await registerTheFirstOwner(page);
  await createTheFirstCabinet(page, "Zuhause");
  const anna = await newOwnerInvitedBy(page, browser, "anna");
  await openSettingsOf(page, "Zuhause");

  const link = await createACabinetInvitation(page);
  await expect(page.getByRole("region", { name: "Einladungslinks" }).getByRole("listitem")).toHaveCount(1);
  await joinZuhause(anna, link);

  await openSettingsOf(anna, "Zuhause");
  await expect(membersOn(anna)).toHaveText(["anna du", /^florian/u]);
  await anna.getByRole("link", { name: "Zurück zum Barschrank" }).click();
  await addABottleByHand(anna, "Talisker 10", "Whisky");

  await page.reload();
  await expect(membersOn(page)).toHaveText([/^anna/u, "florian du"]);
  await page.getByRole("link", { name: "Zurück zum Barschrank" }).click();
  await expect(page.getByRole("link", { name: /Talisker 10/u })).toBeVisible();
  await openTheAccountPage(page);
  await expect(page.getByRole("listitem").filter({ hasText: "„Zuhause“" })).toHaveText(
    /anna.*hat die Einladung in „Zuhause“ angenommen/u,
  );

  await anna.goto(link);
  await expect(anna.getByText("Diese Einladung wurde schon benutzt. Bitte frag nach einer neuen.")).toBeVisible();
});

test("a signed-out Owner signs in from the join page and joins", async ({ page, browser }) => {
  await registerTheFirstOwner(page);
  await createTheFirstCabinet(page, "Zuhause");
  await (await newOwnerInvitedBy(page, browser, "anna")).context().close();
  await openSettingsOf(page, "Zuhause");
  const link = await createACabinetInvitation(page);

  const anna = await (await browser.newContext()).newPage();
  await anna.goto(link);
  await expect(anna.getByText("florian lädt dich in den Barschrank „Zuhause“ ein")).toBeVisible();
  await anna.getByRole("link", { name: "Anmelden" }).click();
  await anna.getByLabel("Benutzername").fill("anna");
  await anna.getByLabel("Passwort", { exact: true }).fill(password);
  await anna.getByRole("button", { name: "Anmelden" }).click();
  await anna.getByRole("button", { name: "Beitreten" }).click();

  await expect(anna.getByRole("heading", { level: 1, name: "Zuhause", exact: true })).toBeVisible();
});

test("a withdrawn Cabinet Invitation says so", async ({ page, browser }) => {
  await registerTheFirstOwner(page);
  await createTheFirstCabinet(page, "Zuhause");
  await openSettingsOf(page, "Zuhause");
  const link = await createACabinetInvitation(page);

  await page.getByRole("region", { name: "Einladungslinks" }).getByRole("button", { name: "Zurückziehen" }).click();
  await expect(page.getByRole("region", { name: "Einladungslinks" }).getByRole("listitem")).toHaveCount(0);

  const friend = await (await browser.newContext()).newPage();
  await friend.goto(link);
  await expect(friend.getByText("Diese Einladung wurde zurückgezogen. Bitte frag nach einer neuen.")).toBeVisible();
});

test("someone without an account registers through a Cabinet Invitation and lands in the shared Cabinet", async ({
  page,
  browser,
}) => {
  await registerTheFirstOwner(page);
  await createTheFirstCabinet(page, "Zuhause");
  await addABottleByHand(page, "Metaxa 12 Stars", "Brandy & Cognac");
  await openSettingsOf(page, "Zuhause");
  const link = await createACabinetInvitation(page);

  const ben = await (await browser.newContext()).newPage();
  await ben.goto(link);
  await ben.getByRole("link", { name: "Konto erstellen" }).click();
  await expect(ben.getByText("florian lädt dich in den Barschrank „Zuhause“ ein")).toBeVisible();
  await expect(ben.getByLabel("Einrichtungscode")).toHaveCount(0);
  await ben.getByLabel("Benutzername").fill("ben");
  await ben.getByLabel("Passwort", { exact: true }).fill(password);
  await ben.getByRole("button", { name: "Konto erstellen" }).click();
  await keepTheRecoveryCode(ben);

  await expect(ben.getByRole("heading", { level: 1, name: "Zuhause", exact: true })).toBeVisible();
  await expect(ben.getByRole("link", { name: /Metaxa 12 Stars/u })).toBeVisible();
  await openSettingsOf(ben, "Zuhause");
  await expect(membersOn(ben)).toHaveText(["ben du", /^florian/u]);
  await page.goto("/account");
  await expect(page.getByRole("listitem").filter({ hasText: "„Zuhause“" })).toHaveText(
    /ben.*hat die Einladung in „Zuhause“ angenommen/u,
  );
});
