import type { Page } from "@playwright/test";
import { claudeAnswers, lastClaudeRequest, resetClaude } from "./anthropicStub";
import { aBottlePhoto, month } from "./autofill";
import { addABottleByHand } from "./bottles";
import { removeEveryOwner, resetTheBudget, useUpTheAllowanceOfEveryOwner, useUpTheBudget } from "./database";
import { createTheFirstCabinet, registerTheFirstOwner } from "./onboarding";
import { expect, test } from "./test";

test.beforeEach(async () => {
  await removeEveryOwner();
  await resetTheBudget();
  await resetClaude();
});

test.afterEach(async () => {
  await resetTheBudget();
  await resetClaude();
});

const fillButton = (page: Page) => page.getByRole("button", { name: "Leere Felder automatisch ausfüllen" });
const panel = (page: Page) => page.getByRole("region", { name: "Automatisch ausfüllen" });
const field = (page: Page, name: string) => page.getByRole("textbox", { name, exact: true });

async function editAnOlderBottle(page: Page) {
  await registerTheFirstOwner(page);
  await createTheFirstCabinet(page, "Zuhause");
  await addABottleByHand(page, "Mein Lagavulin", "Whisky");
  await page.getByRole("link", { name: /Mein Lagavulin/u }).click();
  await page.getByRole("link", { name: "Bearbeiten" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Bearbeiten" })).toBeVisible();
}

async function addAPhoto(page: Page, number = 1) {
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Foto hinzufügen" }).click();
  await (await chooser).setFiles(await aBottlePhoto(page));
  await expect(page.getByRole("img", { name: `Foto ${number} von Mein Lagavulin` })).toBeVisible();
}

test("Autofill fills only the empty fields of an older Bottle from its stored photo", async ({ page }) => {
  await editAnOlderBottle(page);
  await expect(fillButton(page)).toHaveAttribute("aria-disabled", "true");
  await expect(fillButton(page)).toHaveAccessibleDescription(
    "Dafür braucht die Flasche ein Foto. Füge unten eins hinzu.",
  );
  await addAPhoto(page);
  await expect(fillButton(page)).toHaveAccessibleDescription(`Noch 30 von 30 im ${month()} · überschreibt nichts`);

  await fillButton(page).click();

  await expect(panel(page).getByText("Automatisch ausgefüllt")).toBeVisible();
  await expect(panel(page).getByText(`Noch 29 von 30 im ${month()}`)).toBeVisible();
  await expect(field(page, "Name")).toHaveValue("Mein Lagavulin");
  await expect(field(page, "Name")).not.toHaveAccessibleDescription("Vorschlag");
  await expect(field(page, "Hersteller oder Brennerei")).toHaveValue("Lagavulin");
  await expect(field(page, "Hersteller oder Brennerei")).toHaveAccessibleDescription("Vorschlag");

  await page.getByRole("button", { name: "Speichern" }).click();

  await expect(page.getByRole("heading", { level: 1, name: "Mein Lagavulin" })).toBeVisible();
  await expect(page.getByText("Lagavulin", { exact: true })).toBeVisible();
});

test("a back photo added to an older Bottle is read together with its front in one Autofill", async ({ page }) => {
  await editAnOlderBottle(page);
  await addAPhoto(page);
  await addAPhoto(page, 2);
  await expect(fillButton(page)).toHaveAccessibleDescription(`Noch 30 von 30 im ${month()} · überschreibt nichts`);

  await fillButton(page).click();

  await expect(field(page, "Hersteller oder Brennerei")).toHaveValue("Lagavulin");
  await expect(panel(page).getByText(`Noch 29 von 30 im ${month()}`)).toBeVisible();
  expect(await lastClaudeRequest()).toMatchObject({
    body: { messages: [{ content: [{ type: "image" }, { type: "image" }, { type: "text" }] }] },
  });
});

test("a field the Owner clears gets a new suggestion, and a failure can be tried again", async ({ page }) => {
  await editAnOlderBottle(page);
  await addAPhoto(page);
  await field(page, "Name").clear();
  await claudeAnswers("overloaded");

  await fillButton(page).click();

  await expect(panel(page).getByText("Automatisch ausfüllen hat gerade nicht geklappt.")).toBeVisible();
  await expect(panel(page).getByText(`Noch 30 von 30 im ${month()}`)).toBeVisible();
  await claudeAnswers("bottle-recognised");
  await panel(page).getByRole("button", { name: "Erneut versuchen" }).click();
  await expect(field(page, "Name")).toHaveValue("Lagavulin 16");
  await expect(field(page, "Name")).toHaveAccessibleDescription("Vorschlag");
});

test("with the Allowance used up the button says when Autofill is back", async ({ page }) => {
  await editAnOlderBottle(page);
  await useUpTheAllowanceOfEveryOwner(30);
  await page.reload();

  await addAPhoto(page);

  await expect(fillButton(page)).toHaveAttribute("aria-disabled", "true");
  await expect(fillButton(page)).toHaveAccessibleDescription(
    `Autofill-Kontingent für ${month()} aufgebraucht – ab 1. ${month(1)} wieder verfügbar.`,
  );
});

test("with the Budget used up for everyone the edit page says so like a new Bottle", async ({ page }) => {
  await editAnOlderBottle(page);
  await addAPhoto(page);
  await useUpTheBudget();

  await fillButton(page).click();

  await expect(
    panel(page).getByText(
      `Autofill-Budget aller Besitzer für ${month()} aufgebraucht – ab 1. ${month(1)} wieder verfügbar. Dein eigenes Kontingent bleibt unberührt. Du kannst die Flasche von Hand anlegen.`,
    ),
  ).toBeVisible();
  await expect(field(page, "Hersteller oder Brennerei")).toHaveValue("");
});
