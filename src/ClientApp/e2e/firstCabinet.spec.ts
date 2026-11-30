import type { Browser, Page } from "@playwright/test";
import { removeEveryOwner } from "./database";
import { expect, test } from "./test";

const bootstrapCode = process.env.AUTH_BOOTSTRAP_CODE ?? "local-bootstrap-code";
const password = "correct horse battery staple";

test.beforeEach(async () => {
  await removeEveryOwner();
});

async function registerTheFirstOwner(page: Page) {
  await page.goto("/sign-up");
  await page.getByLabel("Einrichtungscode").fill(bootstrapCode);
  await page.getByLabel("Benutzername").fill("florian");
  await page.getByLabel("Passwort", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Konto erstellen" }).click();
  await expect(page.getByRole("heading", { name: "Dein Wiederherstellungscode" })).toBeVisible();
  await page.getByRole("checkbox", { name: "Ich habe den Code sicher aufbewahrt." }).click();
  await page.getByRole("button", { name: "Weiter" }).click();
}

async function createTheFirstCabinet(page: Page, name: string) {
  await expect(page.getByRole("heading", { name: "Lege deinen ersten Barschrank an" })).toBeVisible();
  await page.getByLabel("Name").fill(name);
  await page.getByRole("button", { name: "Barschrank anlegen" }).click();
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
}

async function signIn(browser: Browser) {
  const page = await (await browser.newContext()).newPage();
  await page.goto("/sign-in");
  await page.getByLabel("Benutzername").fill("florian");
  await page.getByLabel("Passwort", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Anmelden" }).click();
  return page;
}

test("a new Owner names their first Cabinet and lands in it, empty, with the bottom bar", async ({ page }) => {
  await registerTheFirstOwner(page);
  await expect(page).toHaveURL(/\/cabinets\/new$/u);

  await page.getByRole("button", { name: "Barschrank anlegen" }).click();
  await expect(page.getByRole("textbox", { name: "Name" })).toHaveAccessibleDescription(
    "Höchstens 40 Zeichen. Gib dem Barschrank einen Namen.",
  );
  await createTheFirstCabinet(page, "Zuhause");

  await expect(page).toHaveURL(/\/cabinets\/[0-9a-f-]{36}$/u);
  await expect(page.getByRole("heading", { name: "Noch keine Flaschen" })).toBeVisible();
  const bottomBar = page.getByRole("navigation", { name: "Barschrank" });
  await expect(bottomBar.getByRole("link", { name: "Flaschen" })).toHaveAttribute("aria-current", "page");

  await bottomBar.getByRole("link", { name: "Karte" }).click();
  await expect(page.getByRole("heading", { name: "Die Karte" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 1, name: "Zuhause" })).toBeVisible();

  await bottomBar.getByRole("link", { name: "Flaschen" }).click();
  await page.getByRole("link", { name: "Erste Flasche hinzufügen" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Flasche hinzufügen" })).toBeVisible();
  await page.getByRole("link", { name: "Zurück zum Barschrank" }).click();
  await expect(page.getByRole("heading", { name: "Noch keine Flaschen" })).toBeVisible();
});

test("a returning Owner opening / lands in their Cabinet, on any device", async ({ page, browser }) => {
  await registerTheFirstOwner(page);
  await createTheFirstCabinet(page, "Zuhause");
  const cabinet = page.url();

  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "Zuhause" })).toBeVisible();
  expect(page.url()).toBe(cabinet);

  const otherDevice = await signIn(browser);
  await expect(otherDevice.getByRole("heading", { level: 1, name: "Zuhause" })).toBeVisible();
  expect(otherDevice.url()).toBe(cabinet);
});

test("another Owner's Cabinet is not found", async ({ page, browser }) => {
  await registerTheFirstOwner(page);
  await createTheFirstCabinet(page, "Zuhause");
  const cabinet = page.url();
  await page.getByRole("link", { name: "Konto", exact: true }).click();
  await page.getByRole("button", { name: "Einladung erstellen" }).click();
  const link = (await page.getByText(/\/sign-up\?invitation=/u).textContent()) ?? "";

  const niko = await (await browser.newContext()).newPage();
  await niko.goto(link);
  await niko.getByLabel("Benutzername").fill("niko");
  await niko.getByLabel("Passwort", { exact: true }).fill(password);
  await niko.getByRole("button", { name: "Konto erstellen" }).click();
  await niko.getByRole("checkbox", { name: "Ich habe den Code sicher aufbewahrt." }).click();
  await niko.getByRole("button", { name: "Weiter" }).click();
  await expect(niko.getByRole("heading", { name: "Lege deinen ersten Barschrank an" })).toBeVisible();

  await niko.goto(cabinet);

  await expect(niko.getByRole("heading", { name: "Diesen Barschrank gibt es nicht" })).toBeVisible();
  await expect(niko.getByText("Zuhause")).toHaveCount(0);
});
