import type { Page } from "@playwright/test";
import { expect, test } from "./test";
import {
  aCabinetWithWhiskies,
  aSuggestedTasting,
  expectTheOrder,
  inOurOrder,
  leaveNoTastingCounters,
  lineUp,
  openTheTastings,
  startCreating,
  startWithoutTastings,
  suggestedThread,
  suggestedTitle,
} from "./tastings";

test.beforeEach(startWithoutTastings);

test.afterEach(leaveNoTastingCounters);

const byAge = ["Ardbeg 10", "Balvenie 12", "Clynelish 14"];
const editor = "Flaschen und Reihenfolge";

async function openTheEditor(page: Page) {
  await page.getByRole("link", { name: "Flaschen und Reihenfolge ändern" }).click();
  await expect(page.getByRole("heading", { level: 1, name: editor })).toBeVisible();
}

async function save(page: Page) {
  await page.getByRole("button", { name: "Speichern" }).click();
  await expect(page.getByRole("heading", { level: 1, name: editor })).toHaveCount(0);
}

test("a Tasting made by hand is ordered by our rule and can be reordered, have a Bottle swapped and one removed", async ({
  page,
}) => {
  await aCabinetWithWhiskies(page, ["Dalmore 15"]);
  await openTheTastings(page);
  await startCreating(page);
  await page.getByRole("link", { name: "Lieber selbst zusammenstellen" }).click();
  for (const name of inOurOrder) {
    await page.getByRole("checkbox", { name: new RegExp(`^${name}`, "u") }).check();
  }
  await page.getByRole("button", { name: "Tasting anlegen" }).click();
  await expect(page.getByText("Von Hand zusammengestellt")).toBeVisible();
  await expectTheOrder(page, byAge);

  await openTheEditor(page);
  await page.getByRole("button", { name: "Ardbeg 10 nach unten" }).click();
  await page.getByRole("button", { name: "Balvenie 12 austauschen" }).click();
  await page
    .getByRole("dialog", { name: "Flasche auswählen" })
    .getByRole("button", { name: /Dalmore 15/u })
    .click();
  await page.getByRole("button", { name: "Clynelish 14 entfernen" }).click();
  await save(page);

  await expectTheOrder(page, ["Dalmore 15", "Ardbeg 10"]);
  await expect(lineUp(page)).toHaveCount(2);
  await page.reload();
  await expectTheOrder(page, ["Dalmore 15", "Ardbeg 10"]);
  await expect(lineUp(page)).toHaveCount(2);
});

test("a suggested Line-up loses its thread only when it is changed", async ({ page }) => {
  await aSuggestedTasting(page);
  await openTheEditor(page);
  await expect(page.getByRole("button", { name: "Speichern" })).toBeDisabled();
  await page.getByRole("link", { name: "Zurück zum Tasting" }).click();
  await expect(page.getByText(suggestedThread)).toBeVisible();

  await openTheEditor(page);
  await page.getByRole("button", { name: "Ardbeg 10 nach oben" }).click();
  await save(page);

  await expectTheOrder(page, ["Clynelish 14", "Ardbeg 10", "Balvenie 12"]);
  await expect(page.getByRole("heading", { name: suggestedTitle })).toBeVisible();
  await expect(page.getByText(suggestedThread)).toHaveCount(0);
});

test("a deleted Tasting is gone from the list", async ({ page }) => {
  await aSuggestedTasting(page);

  await page.getByRole("button", { name: "Tasting löschen" }).click();
  await page
    .getByRole("dialog", { name: "Tasting löschen?" })
    .getByRole("button", { name: "Endgültig löschen" })
    .click();

  await expect(page.getByRole("heading", { level: 1, name: "Whisky-Tastings" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Heute kommen Freunde?" })).toBeVisible();
  await expect(page.getByRole("link", { name: new RegExp(suggestedTitle, "u") })).toHaveCount(0);
});

async function deleteTheBottle(page: Page, name: string) {
  await page.getByRole("link", { name: "Zurück zu den Tastings" }).click();
  await page.getByRole("link", { name: "Zurück zum Barschrank" }).click();
  await page.getByRole("link", { name: new RegExp(name, "u") }).click();
  await page.getByRole("link", { name: "Bearbeiten" }).click();
  await page.getByRole("button", { name: "Flasche löschen" }).click();
  await page
    .getByRole("dialog", { name: "Flasche löschen?" })
    .getByRole("button", { name: "Endgültig löschen" })
    .click();
  await expect(page.getByRole("heading", { level: 1, name: "Zuhause" })).toBeVisible();
}

test("a deleted Bottle leaves its Dram in the Tasting", async ({ page }) => {
  await aSuggestedTasting(page);

  await deleteTheBottle(page, "Balvenie 12");
  await openTheTastings(page);
  await page.getByRole("link", { name: new RegExp(suggestedTitle, "u") }).click();

  await expectTheOrder(page, inOurOrder);
  const gone = lineUp(page).filter({ hasText: "Balvenie 12" });
  await expect(gone).toContainText("Nicht mehr im Barschrank");
  await expect(gone.getByRole("link", { name: "Balvenie 12 austauschen" })).toBeVisible();
});
