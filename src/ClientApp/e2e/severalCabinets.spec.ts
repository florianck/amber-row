import { removeEveryOwner } from "./database";
import { createTheFirstCabinet, registerTheFirstOwner } from "./onboarding";
import { expect, test } from "./test";

const aCabinetPage = /\/cabinets\/[\da-f-]{36}$/u;

test.beforeEach(async () => {
  await removeEveryOwner();
});

test("an Owner creates a second Cabinet, switches between both and renames one", async ({ page }) => {
  await registerTheFirstOwner(page);
  await createTheFirstCabinet(page, "Zuhause");
  await expect(page).toHaveURL(aCabinetPage);
  const home = page.url();

  await page.getByRole("button", { name: "Zuhause" }).click();
  const sheet = page.getByRole("dialog", { name: "Barschränke" });
  await sheet.getByRole("link", { name: "Neuer Barschrank" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Neuer Barschrank" })).toBeVisible();
  await page.getByLabel("Name").fill("Büro");
  await page.getByRole("button", { name: "Anlegen" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Büro", exact: true })).toBeVisible();
  await expect(page).not.toHaveURL(home);
  await expect(page).toHaveURL(aCabinetPage);
  const office = page.url();
  expect(office).not.toBe(home);

  await page.getByRole("button", { name: "Büro" }).click();
  await expect(sheet.getByRole("list", { name: "Deine Barschränke" }).getByRole("link")).toHaveText([
    "▤Büro✓",
    "▤Zuhause",
  ]);
  await sheet.getByRole("link", { name: "Zuhause" }).click();
  await expect(sheet).toBeHidden();
  await expect(page.getByRole("heading", { level: 1, name: "Zuhause", exact: true })).toBeVisible();
  await expect(page).toHaveURL(home);

  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "Zuhause", exact: true })).toBeVisible();
  await expect(page).toHaveURL(home);

  await page.getByRole("button", { name: "Zuhause" }).click();
  await sheet.getByRole("link", { name: "Einstellungen von „Zuhause“" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Barschrank „Zuhause“" })).toBeVisible();
  await page.getByLabel("Name", { exact: true }).fill(" ");
  await page.getByRole("button", { name: "Speichern" }).click();
  await expect(page.getByRole("textbox", { name: "Name", exact: true })).toHaveAccessibleDescription(
    "Höchstens 40 Zeichen. Gib dem Barschrank einen Namen.",
  );
  await page.getByLabel("Name", { exact: true }).fill("Wohnzimmer");
  await page.getByRole("button", { name: "Speichern" }).click();

  await expect(page.getByRole("heading", { level: 1, name: "Wohnzimmer", exact: true })).toBeVisible();
  await expect(page).toHaveURL(home);
  await page.getByRole("button", { name: "Wohnzimmer" }).click();
  await expect(sheet.getByRole("list", { name: "Deine Barschränke" }).getByRole("link")).toHaveText([
    "▤Büro",
    "▤Wohnzimmer✓",
  ]);
});
