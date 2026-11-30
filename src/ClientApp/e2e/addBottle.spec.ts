import type { Page } from "@playwright/test";
import { removeEveryOwner } from "./database";
import { expect, test } from "./test";

const bootstrapCode = process.env.AUTH_BOOTSTRAP_CODE ?? "local-bootstrap-code";
const password = "correct horse battery staple";

test.beforeEach(async () => {
  await removeEveryOwner();
});

async function openANewCabinet(page: Page) {
  await page.goto("/sign-up");
  await page.getByLabel("Einrichtungscode").fill(bootstrapCode);
  await page.getByLabel("Benutzername").fill("florian");
  await page.getByLabel("Passwort", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Konto erstellen" }).click();
  await page.getByRole("checkbox", { name: "Ich habe den Code sicher aufbewahrt." }).click();
  await page.getByRole("button", { name: "Weiter" }).click();
  await expect(page.getByRole("heading", { name: "Lege deinen ersten Barschrank an" })).toBeVisible();
  await page.getByLabel("Name").fill("Zuhause");
  await page.getByRole("button", { name: "Barschrank anlegen" }).click();
  await expect(page.getByRole("heading", { name: "Noch keine Flaschen" })).toBeVisible();
}

async function chooseSpiritCategory(page: Page, category: string) {
  await page.getByRole("button", { name: /^Spirituosenart/u }).click();
  await page.getByRole("dialog", { name: "Spirituosenart" }).getByRole("button", { name: category }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
}

test("an Owner adds a Bottle by hand, lands on its page and finds it under its Spirit Category", async ({ page }) => {
  await openANewCabinet(page);

  await page
    .getByRole("navigation", { name: "Barschrank" })
    .getByRole("button", { name: "Flasche hinzufügen" })
    .click();
  const sheet = page.getByRole("dialog", { name: "Flasche hinzufügen" });
  await expect(sheet.getByRole("button", { name: /Foto aufnehmen/u })).toBeDisabled();
  await sheet.getByRole("link", { name: /Ohne Foto fortfahren/u }).click();

  await expect(page.getByRole("heading", { level: 1, name: "Flasche hinzufügen" })).toBeVisible();
  await expect(page.getByText("in Zuhause")).toBeVisible();
  await page.getByRole("textbox", { name: "Name" }).fill("Metaxa 12 Stars");
  await page.getByRole("textbox", { name: "Hersteller oder Brennerei" }).fill("Metaxa");
  await expect(page.getByRole("button", { name: "Speichern" })).toHaveAccessibleDescription(
    "Bitte wähle eine Spirituosenart.",
  );
  await chooseSpiritCategory(page, "Brandy & Cognac");
  await page.getByRole("textbox", { name: "Stil" }).fill("Amber Spirit");
  await page.getByRole("combobox", { name: "Land" }).selectOption({ label: "Griechenland" });
  await page.getByRole("textbox", { name: "Region" }).fill("Attika");
  await page.getByRole("textbox", { name: "Alter (Jahre)" }).fill("12");
  await page.getByRole("textbox", { name: "Alkohol (% vol.)" }).fill("40,5");
  await page.getByRole("textbox", { name: "Inhalt (ml)" }).fill("700");
  await page.getByRole("textbox", { name: "Beschreibung" }).fill("Griechischer Brandy mit Muskatwein.");
  await page.getByRole("textbox", { name: "Nase" }).fill("Honig, Rosenblätter");
  await page.getByRole("textbox", { name: "Notiz" }).fill("Geschenk von Niko");
  await page.getByRole("button", { name: "Speichern" }).click();

  await expect(page.getByText("Gespeichert und auf der Karte")).toBeVisible();
  await expect(page.getByRole("heading", { level: 1, name: "Metaxa 12 Stars" })).toBeVisible();
  await expect(page.getByText("Brandy & Cognac · Amber Spirit")).toBeVisible();
  await expect(page.getByText("40,5 %")).toBeVisible();
  await expect(page.getByText("Griechenland")).toBeVisible();
  await expect(page.getByText("Honig, Rosenblätter")).toBeVisible();
  await expect(page.getByRole("region", { name: "Nur für dich" })).toContainText("Geschenk von Niko");

  await page.reload();
  await expect(page.getByRole("heading", { level: 1, name: "Metaxa 12 Stars" })).toBeVisible();
  await page.getByRole("link", { name: "Zurück zum Barschrank" }).click();

  const brandies = page.getByRole("region", { name: "Brandy & Cognac" });
  await expect(brandies.getByRole("link", { name: /Metaxa 12 Stars/u })).toBeVisible();
  await expect(brandies).toContainText("Amber Spirit · 12 Jahre · 40,5 %");
  await expect(page.getByText("1 Flasche auf der Karte")).toBeVisible();
});

test("two identical Bottles are two Bottles, each under its Spirit Category", async ({ page }) => {
  await openANewCabinet(page);

  for (const [name, category] of [
    ["Monkey 47", "Gin"],
    ["Monkey 47", "Gin"],
    ["Lagavulin 16", "Whisky"],
  ] as const) {
    await page
      .getByRole("navigation", { name: "Barschrank" })
      .getByRole("button", { name: "Flasche hinzufügen" })
      .click();
    await page
      .getByRole("dialog", { name: "Flasche hinzufügen" })
      .getByRole("link", { name: /Ohne Foto/u })
      .click();
    await page.getByRole("textbox", { name: "Name" }).fill(name);
    await chooseSpiritCategory(page, category);
    await page.getByRole("button", { name: "Speichern" }).click();
    await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
    await page.getByRole("link", { name: "Zurück zum Barschrank" }).click();
  }

  await expect(page.getByRole("heading", { level: 2 })).toHaveText(["Whisky", "Gin"]);
  await expect(page.getByRole("region", { name: "Gin" }).getByRole("link")).toHaveCount(2);
  await expect(page.getByText("3 Flaschen auf der Karte")).toBeVisible();
});

test("an unknown Bottle is not found", async ({ page }) => {
  await openANewCabinet(page);

  await page.goto("/bottles/00000000-0000-4000-8000-000000000000");

  await expect(page.getByRole("heading", { name: "Diese Flasche gibt es nicht" })).toBeVisible();
});
