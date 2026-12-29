import type { Browser, Page } from "@playwright/test";
import { addABottleByHand } from "./bottles";
import { removeEveryOwner } from "./database";
import {
  createACabinetInvitation,
  idIn,
  joinZuhause,
  membersOn,
  newOwnerInvitedBy,
  openSettingsOf,
  openTheAccountPage,
} from "./members";
import { createTheFirstCabinet, registerTheFirstOwner } from "./onboarding";
import { expect, test } from "./test";

test.beforeEach(async () => {
  await removeEveryOwner();
});

async function shareZuhauseWithAnna(page: Page, browser: Browser): Promise<{ anna: Page; zuhause: string }> {
  await registerTheFirstOwner(page);
  await createTheFirstCabinet(page, "Zuhause");
  const zuhause = idIn(page);
  const anna = await newOwnerInvitedBy(page, browser, "anna");
  await openSettingsOf(page, "Zuhause");
  await joinZuhause(anna, await createACabinetInvitation(page));
  return { anna, zuhause };
}

test("a Member leaves a shared Cabinet and the other Member stays alone in it", async ({ page, browser }) => {
  const { anna } = await shareZuhauseWithAnna(page, browser);
  await openSettingsOf(anna, "Zuhause");

  await anna.getByRole("button", { name: "Barschrank verlassen" }).click();
  const sheet = anna.getByRole("dialog", { name: "Barschrank verlassen?" });
  await expect(sheet).toContainText("„Zuhause“ bleibt mit allen Flaschen bei florian.");
  await sheet.getByRole("button", { name: "Verlassen" }).click();

  await expect(anna.getByRole("heading", { name: "Lege deinen ersten Barschrank an" })).toBeVisible();
  await page.reload();
  await expect(membersOn(page)).toHaveText(["florian du"]);
});

test("a Member removes another, who no longer finds the Cabinet", async ({ page, browser }) => {
  const { anna, zuhause } = await shareZuhauseWithAnna(page, browser);
  await anna.goto("/cabinets/new");
  await anna.getByLabel("Name").fill("Büro");
  await anna.getByRole("button", { name: "Anlegen" }).click();
  await expect(anna.getByRole("heading", { level: 1, name: "Büro" })).toBeVisible();

  await page.reload();
  await page.getByRole("button", { name: "anna entfernen" }).click();
  await page.getByRole("dialog", { name: "anna entfernen?" }).getByRole("button", { name: "Entfernen" }).click();
  await expect(membersOn(page)).toHaveText(["florian du"]);

  await anna.reload();
  await anna.getByRole("button", { name: "Büro" }).click();
  await expect(
    anna
      .getByRole("dialog", { name: "Barschränke" })
      .getByRole("list", { name: "Deine Barschränke" })
      .getByRole("link"),
  ).toHaveText(["▤Büro✓"]);
  await anna.goto(`/cabinets/${zuhause}`);
  await expect(anna.getByRole("heading", { name: "Diesen Barschrank gibt es nicht" })).toBeVisible();
});

test("deleting a shared Cabinet names the other Member, and the last Member deletes instead of leaving", async ({
  page,
  browser,
}) => {
  const { anna, zuhause } = await shareZuhauseWithAnna(page, browser);
  await page.reload();
  await expect(page.getByRole("region", { name: "Barschrank löschen" })).toContainText(
    "Löscht „Zuhause“ auch für anna. Er enthält keine Flaschen.",
  );
  await page.getByRole("button", { name: "anna entfernen" }).click();
  await page.getByRole("dialog", { name: "anna entfernen?" }).getByRole("button", { name: "Entfernen" }).click();
  await expect(membersOn(page)).toHaveText(["florian du"]);

  await expect(page.getByRole("button", { name: "Barschrank verlassen" })).toHaveCount(0);
  const deletion = page.getByRole("region", { name: "Barschrank löschen" });
  await expect(deletion).toContainText("Löscht „Zuhause“. Er enthält keine Flaschen.");
  await deletion.getByLabel("Name zur Bestätigung").fill("Zuhause");
  await deletion.getByRole("button", { name: "Endgültig löschen" }).click();
  await expect(page.getByRole("heading", { name: "Lege deinen ersten Barschrank an" })).toBeVisible();

  await anna.goto(`/menu/${zuhause}`);
  await expect(anna.getByRole("heading", { name: "Diese Karte gibt es nicht" })).toBeVisible();
});

test("a Member who deletes their account leaves the shared Cabinet with every Bottle to the others", async ({
  page,
  browser,
}) => {
  const { anna, zuhause } = await shareZuhauseWithAnna(page, browser);
  await addABottleByHand(anna, "Talisker 10", "Whisky");
  await openTheAccountPage(anna);
  await expect(anna.getByRole("region", { name: "Konto löschen" })).toContainText(
    "Geteilte Barschränke bleiben mit allen Flaschen bei ihren anderen Mitgliedern.",
  );
  await anna.getByLabel("Benutzername zur Bestätigung").fill("anna");
  await anna.getByRole("button", { name: "Endgültig löschen" }).click();
  await expect(anna.getByRole("link", { name: "Konto erstellen" })).toBeVisible();

  await page.reload();
  await expect(membersOn(page)).toHaveText(["florian du"]);
  await page.goto(`/cabinets/${zuhause}`);
  await expect(page.getByRole("link", { name: /Talisker 10/u })).toBeVisible();
  await page.goto(`/menu/${zuhause}`);
  await expect(page.getByText("Talisker 10").first()).toBeVisible();
});

test("a Bottle the other Member deleted says so at the next tap and leaves the list", async ({ page, browser }) => {
  const { anna, zuhause } = await shareZuhauseWithAnna(page, browser);
  await page.goto(`/cabinets/${zuhause}`);
  const bottle = await addABottleByHand(page, "Talisker 10", "Whisky");
  await anna.clock.install();
  await anna.goto(`/cabinets/${zuhause}`);
  const row = anna.getByRole("link", { name: /Talisker 10/u });
  await row.click();
  await expect(anna.getByRole("heading", { level: 1, name: "Talisker 10" })).toBeVisible();
  await anna.getByRole("link", { name: "Zurück zum Barschrank" }).click();
  await expect(row).toBeVisible();
  await page.evaluate((id) => fetch(`/api/bottles/${id}`, { method: "DELETE" }), bottle);
  // A tap asks again only for what was answered more than 5 seconds ago.
  await anna.clock.fastForward("00:06");

  await row.click();

  await expect(anna.getByRole("heading", { name: "Diese Flasche gibt es nicht" })).toBeVisible();
  await anna.goBack();
  await expect(anna.getByRole("heading", { level: 1, name: "Zuhause" })).toBeVisible();
  await expect(row).toHaveCount(0);
});
