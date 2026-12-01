import { readFile } from "node:fs/promises";
import type { Download, Page } from "@playwright/test";
import { addABottleByHand, chooseSpiritCategory } from "./bottles";
import { removeEveryOwner } from "./database";
import { createTheFirstCabinet, registerTheFirstOwner } from "./onboarding";
import { expect, test } from "./test";

test.beforeEach(async () => {
  await removeEveryOwner();
});

async function pagesOf(download: Download): Promise<number> {
  const pdf = await readFile(await download.path(), "latin1");
  expect(pdf.startsWith("%PDF-")).toBe(true);
  return pdf.match(/\/Type\s*\/Page(?!s)/gu)?.length ?? 0;
}

const printedFile = /\/api\/(?:menus|bottles)\/[^/]+\/(?:printed-menu|cover-page|menu-page)$/u;

async function downloadBy(page: Page, click: () => Promise<void>): Promise<Download> {
  const download = page.waitForEvent("download");
  const response = page.waitForResponse((answer) => printedFile.test(new URL(answer.url()).pathname));
  await click();
  expect((await response).headers()["content-type"]).toBe("application/pdf");
  return download;
}

test("the Owner prints the whole Printed Menu or just its Cover Page from the Karte tab", async ({ page }) => {
  await registerTheFirstOwner(page);
  await createTheFirstCabinet(page, "Zuhause");
  await addABottleByHand(page, "Metaxa 12 Stars", "Brandy & Cognac");
  await addABottleByHand(page, "Talisker 10", "Whisky");
  await page.getByRole("navigation", { name: "Barschrank" }).getByRole("link", { name: "Karte" }).click();

  const whole = await downloadBy(page, () =>
    page.getByRole("button", { name: /Gedruckte Karte\s?Titelseite und 2 Kartenseiten/u }).click(),
  );
  expect(whole.suggestedFilename()).toBe("Gedruckte Karte Zuhause.pdf");
  expect(await pagesOf(whole)).toBe(3);

  const cover = await downloadBy(page, () => page.getByRole("button", { name: /Nur Titelseite/u }).click());
  expect(cover.suggestedFilename()).toBe("Titelseite Zuhause.pdf");
  expect(await pagesOf(cover)).toBe(1);
});

test("the Owner prints a new Bottle's Menu Page from the toast and again from its page", async ({ page }) => {
  await registerTheFirstOwner(page);
  await createTheFirstCabinet(page, "Zuhause");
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
  await page.getByRole("button", { name: "Speichern" }).click();

  const toast = page.getByRole("dialog", { name: "Gespeichert und auf der Karte" });
  const fromToast = await downloadBy(page, () => toast.getByRole("button", { name: "Kartenseite drucken" }).click());
  expect(fromToast.suggestedFilename()).toBe("Kartenseite Metaxa 12 Stars.pdf");
  expect(await pagesOf(fromToast)).toBe(1);

  await expect(page.getByRole("heading", { level: 1, name: "Metaxa 12 Stars" })).toBeVisible();
  const fromPage = await downloadBy(page, () => page.getByRole("button", { name: "Kartenseite", exact: true }).click());
  expect(fromPage.suggestedFilename()).toBe("Kartenseite Metaxa 12 Stars.pdf");
  expect(await pagesOf(fromPage)).toBe(1);
});

test("an Off-menu Bottle has no Menu Page to print", async ({ page }) => {
  await registerTheFirstOwner(page);
  await createTheFirstCabinet(page, "Zuhause");
  await addABottleByHand(page, "Port Ellen 1979", "Whisky");
  await page.getByRole("link", { name: /Port Ellen 1979/u }).click();
  await page.getByRole("link", { name: "Bearbeiten" }).click();
  await page.getByRole("switch", { name: "Auf der Karte zeigen" }).click();
  await page.getByRole("button", { name: "Speichern" }).click();

  await expect(page.getByRole("button", { name: "Kartenseite", exact: true })).toHaveAttribute("aria-disabled", "true");
  await expect(page.getByText("Nur Flaschen auf der Karte haben eine Kartenseite.")).toBeVisible();
});
