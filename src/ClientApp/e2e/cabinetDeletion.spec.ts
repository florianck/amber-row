import type { Page } from "@playwright/test";
import { removeEveryOwner } from "./database";
import { createTheFirstCabinet, registerTheFirstOwner } from "./onboarding";
import { expect, test } from "./test";

test.beforeEach(async () => {
  await removeEveryOwner();
});

function idIn(page: Page) {
  return new URL(page.url()).pathname.split("/").at(-1) ?? "";
}

async function addBottle(page: Page, name: string): Promise<string> {
  await page
    .getByRole("navigation", { name: "Barschrank" })
    .getByRole("button", { name: "Flasche hinzufügen" })
    .click();
  await page
    .getByRole("dialog", { name: "Flasche hinzufügen" })
    .getByRole("link", { name: /Ohne Foto/u })
    .click();
  await page.getByRole("textbox", { name: "Name" }).fill(name);
  await page.getByRole("button", { name: /^Spirituosenart/u }).click();
  await page.getByRole("dialog", { name: "Spirituosenart" }).getByRole("button", { name: "Whisky" }).click();
  await page.getByRole("button", { name: "Speichern" }).click();
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
  const id = idIn(page);
  await page.getByRole("link", { name: "Zurück zum Barschrank" }).click();
  return id;
}

async function createAnotherCabinet(page: Page, current: string, name: string) {
  await page.getByRole("button", { name: current }).click();
  await page.getByRole("dialog", { name: "Barschränke" }).getByRole("link", { name: "Neuer Barschrank" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Neuer Barschrank" })).toBeVisible();
  await page.getByLabel("Name").fill(name);
  await page.getByRole("button", { name: "Anlegen" }).click();
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
}

async function openSettingsOf(page: Page, name: string) {
  await page.getByRole("button", { name }).click();
  await page
    .getByRole("dialog", { name: "Barschränke" })
    .getByRole("link", { name: `Einstellungen von „${name}“` })
    .click();
  await expect(page.getByRole("heading", { level: 1, name: `Barschrank „${name}“` })).toBeVisible();
}

test("an Owner deletes a Cabinet with its Bottles by typing its name and lands on another Cabinet", async ({
  page,
}) => {
  await registerTheFirstOwner(page);
  await createTheFirstCabinet(page, "Büro");
  await createAnotherCabinet(page, "Büro", "Zuhause");
  const home = idIn(page);
  const metaxa = await addBottle(page, "Metaxa 12 Stars");
  await addBottle(page, "Talisker 10");
  await expect(page.getByText("2 Flaschen auf der Karte")).toBeVisible();

  await openSettingsOf(page, "Zuhause");
  const deletion = page.getByRole("region", { name: "Barschrank löschen" });
  await expect(deletion).toContainText("Löscht „Zuhause“ mit allen 2 Flaschen.");
  const submit = deletion.getByRole("button", { name: "Endgültig löschen" });
  await deletion.getByLabel("Name zur Bestätigung").fill("zuhause");
  await expect(submit).toHaveAttribute("aria-disabled", "true");
  await deletion.getByLabel("Name zur Bestätigung").fill("Zuhause");
  await submit.click();

  await expect(page.getByRole("heading", { level: 1, name: "Büro" })).toBeVisible();
  await page.getByRole("button", { name: "Büro" }).click();
  await expect(
    page
      .getByRole("dialog", { name: "Barschränke" })
      .getByRole("list", { name: "Deine Barschränke" })
      .getByRole("link"),
  ).toHaveText(["▤Büro✓"]);

  await page.goto(`/cabinets/${home}`);
  await expect(page.getByRole("heading", { name: "Diesen Barschrank gibt es nicht" })).toBeVisible();
  await page.goto(`/bottles/${metaxa}`);
  await expect(page.getByRole("heading", { name: "Diese Flasche gibt es nicht" })).toBeVisible();
});

test("deleting the only Cabinet leads back to creating a first one", async ({ page }) => {
  await registerTheFirstOwner(page);
  await createTheFirstCabinet(page, "Zuhause");

  await openSettingsOf(page, "Zuhause");
  const deletion = page.getByRole("region", { name: "Barschrank löschen" });
  await expect(deletion).toContainText("Löscht „Zuhause“. Er enthält keine Flaschen.");
  await deletion.getByLabel("Name zur Bestätigung").fill("Zuhause");
  await deletion.getByRole("button", { name: "Endgültig löschen" }).click();

  await expect(page.getByRole("heading", { name: "Lege deinen ersten Barschrank an" })).toBeVisible();
});
