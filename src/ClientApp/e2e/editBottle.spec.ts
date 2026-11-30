import type { Page } from "@playwright/test";
import { addABottleByHand } from "./bottles";
import { removeEveryOwner } from "./database";
import { createTheFirstCabinet, registerTheFirstOwner } from "./onboarding";
import { expect, test } from "./test";

test.beforeEach(async () => {
  await removeEveryOwner();
});

async function openTheCabinetWithTwoBottles(page: Page) {
  await registerTheFirstOwner(page);
  await createTheFirstCabinet(page, "Zuhause");
  await addABottleByHand(page, "Metaxa 12 Stars", "Brandy & Cognac");
  await addABottleByHand(page, "Talisker 10", "Whisky");
  await expect(page.getByText("2 Flaschen auf der Karte")).toBeVisible();
}

async function editTheBottle(page: Page, name: string, flip: (page: Page) => Promise<void>) {
  await page.getByRole("link", { name: new RegExp(name, "u") }).click();
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
  await page.getByRole("link", { name: "Bearbeiten" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Bearbeiten" })).toBeVisible();
  await flip(page);
  await page.getByRole("button", { name: "Speichern" }).click();
  await expect(page.getByRole("dialog", { name: "Gespeichert" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
}

const flipShownOnMenu = (page: Page) => page.getByRole("switch", { name: "Auf der Karte zeigen" }).click();
const flipFinished = (page: Page) => page.getByRole("switch", { name: "Ausgetrunken" }).click();

test("an Owner marks a Bottle Off-menu and another Finished, then undoes both", async ({ page }) => {
  await openTheCabinetWithTwoBottles(page);

  await editTheBottle(page, "Metaxa 12 Stars", flipShownOnMenu);
  await expect(page.getByText("Nicht auf der Karte")).toBeVisible();
  await page.getByRole("link", { name: "Zurück zum Barschrank" }).click();
  await expect(page.getByRole("heading", { level: 2 })).toHaveText(["Whisky", "Nicht auf der Karte"]);
  await expect(
    page.getByRole("region", { name: "Nicht auf der Karte" }).getByRole("link", { name: /Metaxa 12 Stars/u }),
  ).toBeVisible();
  await expect(page.getByText("1 Flasche auf der Karte")).toBeVisible();

  await editTheBottle(page, "Talisker 10", flipFinished);
  await expect(page.getByText("Ausgetrunken")).toBeVisible();
  await page.getByRole("link", { name: "Zurück zum Barschrank" }).click();
  await expect(page.getByRole("heading", { level: 2 })).toHaveText(["Nicht auf der Karte"]);
  await expect(page.getByText("0 Flaschen auf der Karte")).toBeVisible();
  const finished = page.getByRole("group", { name: "Ausgetrunken 1" });
  await expect(finished.getByRole("link", { name: /Talisker 10/u })).toBeHidden();
  await finished.getByText("Ausgetrunken").click();
  await expect(finished.getByRole("link", { name: /Talisker 10/u })).toBeVisible();

  await editTheBottle(page, "Talisker 10", flipFinished);
  await page.getByRole("link", { name: "Zurück zum Barschrank" }).click();
  await editTheBottle(page, "Metaxa 12 Stars", flipShownOnMenu);
  await page.getByRole("link", { name: "Zurück zum Barschrank" }).click();
  await expect(page.getByRole("heading", { level: 2 })).toHaveText(["Whisky", "Brandy & Cognac"]);
  await expect(page.getByText("2 Flaschen auf der Karte")).toBeVisible();
  await expect(page.getByRole("group", { name: /Ausgetrunken/u })).toHaveCount(0);
});

test("an Owner corrects a Bottle's details on its edit page", async ({ page }) => {
  await openTheCabinetWithTwoBottles(page);
  await page.getByRole("link", { name: /Metaxa 12 Stars/u }).click();
  await page.getByRole("link", { name: "Bearbeiten" }).click();

  const name = page.getByRole("textbox", { name: "Name" });
  await expect(name).toHaveValue("Metaxa 12 Stars");
  await name.fill("");
  await page.getByRole("button", { name: "Speichern" }).click();
  await expect(name).toHaveAccessibleDescription("Gib der Flasche einen Namen.");
  await name.fill("Metaxa Private Reserve");
  await page.getByRole("textbox", { name: "Alter (Jahre)" }).fill("30");
  await page.getByRole("textbox", { name: "Notiz" }).fill("Aus Athen");
  await page.getByRole("button", { name: "Speichern" }).click();

  await expect(page.getByRole("heading", { level: 1, name: "Metaxa Private Reserve" })).toBeVisible();
  await expect(page.getByText("30 J.")).toBeVisible();
  await expect(page.getByRole("region", { name: "Nur für dich" })).toContainText("Aus Athen");
  await page.reload();
  await expect(page.getByRole("heading", { level: 1, name: "Metaxa Private Reserve" })).toBeVisible();
  await page.getByRole("link", { name: "Zurück zum Barschrank" }).click();
  await expect(
    page.getByRole("region", { name: "Brandy & Cognac" }).getByRole("link", { name: /Metaxa Private Reserve/u }),
  ).toContainText("30 Jahre");
});
