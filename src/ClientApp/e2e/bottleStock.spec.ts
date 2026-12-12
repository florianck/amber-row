import type { Page } from "@playwright/test";
import { addABottleByHand } from "./bottles";
import { removeEveryOwner } from "./database";
import { createTheFirstCabinet, registerTheFirstOwner } from "./onboarding";
import { expect, test } from "./test";

test.beforeEach(async () => {
  await removeEveryOwner();
});

async function openTheEditPage(page: Page) {
  await page.getByRole("link", { name: "Bearbeiten" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Bearbeiten" })).toBeVisible();
}

async function menuAddress(page: Page) {
  await page.getByRole("link", { name: "Zurück zum Barschrank" }).click();
  await page.getByRole("navigation", { name: "Barschrank" }).getByRole("link", { name: "Karte" }).click();
  return new URL((await page.getByText(/\/menu\//u).textContent()) ?? "");
}

test("an Owner keeps a Stock no Guest sees and opens the next bottle instead of finishing it", async ({
  page,
  browser,
}) => {
  await registerTheFirstOwner(page);
  await createTheFirstCabinet(page, "Zuhause");
  await addABottleByHand(page, "Monkey 47", "Gin");
  await page.getByRole("link", { name: /Monkey 47/u }).click();

  await openTheEditPage(page);
  await page.getByRole("textbox", { name: "Bestand" }).fill("2");
  await page.getByRole("button", { name: "Speichern" }).click();
  const privateSection = page.getByRole("region", { name: "Nur für dich" });
  await expect(privateSection).toContainText("Bestand: 2 Flaschen");

  const address = await menuAddress(page);
  const guest = await browser.newPage({ baseURL: address.origin });
  await guest.goto(address.pathname);
  await guest.getByRole("link", { name: /Monkey 47/u }).click();
  await expect(guest.getByRole("heading", { level: 1, name: "Monkey 47" })).toBeVisible();
  await expect(guest.getByText(/Bestand|2 Flaschen/u)).toHaveCount(0);
  await guest.close();

  await page.getByRole("navigation", { name: "Barschrank" }).getByRole("link", { name: "Flaschen" }).click();
  await page.getByRole("link", { name: /Monkey 47/u }).click();
  await openTheEditPage(page);
  await expect(page.getByRole("switch", { name: "Ausgetrunken" })).toHaveCount(0);
  await page.getByRole("button", { name: "Nächste öffnen" }).click();
  await expect(page.getByRole("dialog", { name: "Nächste Flasche geöffnet" })).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Bestand" })).toHaveValue("1");
  await expect(page.getByRole("switch", { name: "Ausgetrunken" })).toBeVisible();

  await page.getByRole("link", { name: "Abbrechen, zurück zur Flasche" }).click();
  await expect(privateSection).toContainText("Bestand: 1 Flasche");
  await page.getByRole("link", { name: "Zurück zum Barschrank" }).click();
  await expect(page.getByText("1 Flasche auf der Karte")).toBeVisible();
});
