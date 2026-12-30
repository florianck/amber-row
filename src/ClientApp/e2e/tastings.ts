import type { Page } from "@playwright/test";
import { claudeAnswers, resetClaude } from "./anthropicStub";
import { addABottleThroughTheApi } from "./bottles";
import { removeEveryOwner, resetTheTastingCounters } from "./database";
import { createTheFirstCabinet, registerTheFirstOwner } from "./onboarding";
import { expect } from "./test";

export async function startWithoutTastings() {
  await removeEveryOwner();
  await resetTheTastingCounters();
  await resetClaude();
}

export async function leaveNoTastingCounters() {
  await resetTheTastingCounters();
  await resetClaude();
}

export const privateNote = "Geschenk von Onkel Heinz";

// Claude's stub answers Ardbeg, Balvenie, Clynelish; our rule pours the light one first and the smoky one last.
export const inOurOrder = ["Clynelish 14", "Balvenie 12", "Ardbeg 10"];

export const suggestedTitle = "Vom Obstgarten ans Lagerfeuer";
export const suggestedThread = "Ein Weg von sanft und fruchtig zu kräftig und warm.";

const bottles = [
  { name: "Ardbeg 10", ageInYears: 10, privateNote },
  { name: "Balvenie 12", ageInYears: 12 },
  { name: "Clynelish 14", ageInYears: 14 },
];

export async function aCabinetWithWhiskies(page: Page, more: string[] = []) {
  await registerTheFirstOwner(page);
  await createTheFirstCabinet(page, "Zuhause");
  const cabinet = new URL(page.url()).pathname.split("/").at(-1) ?? "";
  for (const bottle of [...bottles, ...more.map((name) => ({ name }))]) {
    await addABottleThroughTheApi(page, cabinet, { ...bottle, spiritCategory: "whisky" });
  }
  await page.reload();
}

export async function openTheTastings(page: Page) {
  await page.getByRole("link", { name: /^Whisky-Tasting/u }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Whisky-Tastings" })).toBeVisible();
}

export async function startCreating(page: Page) {
  await page.getByRole("link", { name: "Neues Whisky-Tasting" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Neues Whisky-Tasting" })).toBeVisible();
}

export async function askForASuggestion(page: Page, wish?: string) {
  await claudeAnswers("tasting-suggested");
  await page.getByRole("group", { name: "Wie viele Flaschen?" }).getByRole("radio", { name: "3" }).check();
  if (wish !== undefined) {
    await page.getByRole("textbox", { name: "Wunsch für den Abend (optional)" }).fill(wish);
  }
  await page.getByRole("button", { name: "Tasting vorschlagen" }).click();
}

export async function aSuggestedTasting(page: Page) {
  await aCabinetWithWhiskies(page);
  await openTheTastings(page);
  await startCreating(page);
  await askForASuggestion(page);
  await expect(page.getByRole("heading", { name: suggestedTitle })).toBeVisible();
}

export const lineUp = (page: Page, region = "Reihenfolge") =>
  page.getByRole("region", { name: region, exact: true }).getByRole("listitem");

export async function expectTheOrder(page: Page, names: string[], region?: string) {
  await expect(lineUp(page, region)).toContainText(names);
}
