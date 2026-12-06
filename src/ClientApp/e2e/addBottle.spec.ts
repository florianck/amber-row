import type { Page } from "@playwright/test";
import { addABottleByHand, chooseSpiritCategory } from "./bottles";
import { removeEveryOwner } from "./database";
import { createTheFirstCabinet, registerTheFirstOwner } from "./onboarding";
import { expect, test } from "./test";

test.beforeEach(async () => {
  await removeEveryOwner();
});

async function openANewCabinet(page: Page) {
  await registerTheFirstOwner(page);
  await createTheFirstCabinet(page, "Zuhause");
  await expect(page.getByRole("heading", { name: "Noch keine Flaschen" })).toBeVisible();
}

test("an Owner adds a Bottle by hand, lands on its page and finds it under its Spirit Category", async ({ page }) => {
  await openANewCabinet(page);

  await page
    .getByRole("navigation", { name: "Barschrank" })
    .getByRole("button", { name: "Flasche hinzufügen" })
    .click();
  const sheet = page.getByRole("dialog", { name: "Flasche hinzufügen" });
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

function transitionsOnTheNextToast(page: Page): Promise<string[]> {
  return page.evaluate(
    () =>
      new Promise<string[]>((resolve) => {
        const transitions: string[] = [];
        document.addEventListener("transitionrun", ({ target, propertyName }) => {
          if (target instanceof Element && target.closest('[aria-label="Notifications"]') !== null) {
            transitions.push(propertyName);
          }
        });
        let shown = false;
        new MutationObserver(() => {
          const showing = document.querySelector('[aria-label="Notifications"] [role="dialog"]') !== null;
          if (shown && !showing) {
            resolve(transitions);
          }
          shown ||= showing;
        }).observe(document.body, { childList: true, subtree: true });
      }),
  );
}

test("with reduced motion, the toast after saving appears and leaves without fading", async ({ page }) => {
  await openANewCabinet(page);
  const transitions = transitionsOnTheNextToast(page);

  await addABottleByHand(page, "Monkey 47", "Gin");

  await expect(page.getByRole("dialog", { name: "Gespeichert und auf der Karte" })).toBeHidden({ timeout: 10_000 });
  expect(await transitions).toEqual([]);
});

test("two identical Bottles are two Bottles, each under its Spirit Category", async ({ page }) => {
  await openANewCabinet(page);

  await addABottleByHand(page, "Monkey 47", "Gin");
  await addABottleByHand(page, "Monkey 47", "Gin");
  await addABottleByHand(page, "Lagavulin 16", "Whisky");

  await expect(page.getByRole("heading", { level: 2 })).toHaveText(["Whisky", "Gin"]);
  await expect(page.getByRole("region", { name: "Gin" }).getByRole("link")).toHaveCount(2);
  await expect(page.getByText("3 Flaschen auf der Karte")).toBeVisible();
});

test("an unknown Bottle is not found", async ({ page }) => {
  await openANewCabinet(page);

  await page.goto("/bottles/00000000-0000-4000-8000-000000000000");

  await expect(page.getByRole("heading", { name: "Diese Flasche gibt es nicht" })).toBeVisible();
});

test("a text over its limit is marked at its field when the Owner saves, and the Bottle waits for the fix", async ({
  page,
}) => {
  await openANewCabinet(page);
  await page
    .getByRole("navigation", { name: "Barschrank" })
    .getByRole("button", { name: "Flasche hinzufügen" })
    .click();
  await page
    .getByRole("dialog", { name: "Flasche hinzufügen" })
    .getByRole("link", { name: /Ohne Foto/u })
    .click();
  await page.getByRole("textbox", { name: "Name", exact: true }).fill("Metaxa 12 Stars");
  await chooseSpiritCategory(page, "Brandy & Cognac");
  const producer = page.getByRole("textbox", { name: "Hersteller oder Brennerei" });
  await producer.fill("M".repeat(101));
  await expect(page.getByText("101/100")).toBeVisible();

  await page.getByRole("button", { name: "Speichern" }).click();

  await expect(producer).toHaveAttribute("aria-invalid", "true");
  await expect(producer).toHaveAccessibleDescription("Höchstens 100 Zeichen.");
  await expect(producer).toBeFocused();
  await expect(page.getByRole("heading", { level: 1, name: "Flasche hinzufügen" })).toBeVisible();

  await producer.fill("Metaxa");
  await expect(producer).not.toHaveAttribute("aria-invalid");
  await page.getByRole("button", { name: "Speichern" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Metaxa 12 Stars" })).toBeVisible();
});
