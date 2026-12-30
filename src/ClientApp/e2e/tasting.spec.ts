import type { Page } from "@playwright/test";
import { claudeRequestCount, lastClaudeRequest } from "./anthropicStub";
import { expect, test } from "./test";
import {
  aCabinetWithWhiskies,
  aSuggestedTasting,
  askForASuggestion,
  expectTheOrder,
  inOurOrder,
  leaveNoTastingCounters,
  openTheTastings,
  privateNote,
  startCreating,
  startWithoutTastings,
  suggestedThread,
  suggestedTitle,
} from "./tastings";

// The service worker passes /api through, and only without it can the page hold back an answer.
test.use({ serviceWorkers: "block" });

test.beforeEach(startWithoutTastings);

test.afterEach(leaveNoTastingCounters);

async function holdBackTheSuggestion(page: Page) {
  const gate: { open?: () => void } = {};
  const opened = new Promise<void>((resolve) => {
    gate.open = resolve;
  });
  await page.route("**/tastings/suggested", async (route) => {
    await opened;
    await route.continue();
  });
  return () => gate.open?.();
}

test("a Member gets a Tasting suggested for three Bottles and a Wish, in our order", async ({ page }) => {
  await aCabinetWithWhiskies(page);
  await openTheTastings(page);
  await expect(page.getByRole("heading", { name: "Heute kommen Freunde?" })).toBeVisible();
  await startCreating(page);
  const answer = await holdBackTheSuggestion(page);
  const askedBefore = await claudeRequestCount();

  await askForASuggestion(page, "Mein Bruder mag es mild.");

  await expect(page.getByRole("heading", { name: "Dein Abend wird zusammengestellt …" })).toBeVisible();
  answer();

  await expect(page.getByRole("heading", { name: suggestedTitle })).toBeVisible();
  await expect(page.getByText(suggestedThread)).toBeVisible();
  await expectTheOrder(page, inOurOrder);
  const sent = JSON.stringify(await lastClaudeRequest());
  expect(await claudeRequestCount()).toBe(askedBefore + 1);
  expect(sent).toContain("Mein Bruder mag es mild.");
  expect(sent).toContain("Ardbeg 10");
  expect(sent).not.toContain(privateNote);
});

async function openTheQuestion(page: Page, label: string, question: string) {
  await expect(page.getByText(question)).toBeHidden();
  await page.getByText(label, { exact: true }).click();
  await expect(page.getByText(question)).toBeVisible();
}

const atDram = (page: Page, number: number) =>
  expect(page.getByText(`Probe ${number} von 3`, { exact: true })).toBeVisible();

async function walkToTheSecondDramAndComeBack(page: Page) {
  await page.getByRole("link", { name: "Tasting starten" }).click();
  await atDram(page, 1);
  await openTheQuestion(page, "Nase", "Findet ihr Apfel oder Birne?");
  await page.getByRole("link", { name: "Weiter zu Probe 2" }).click();
  await atDram(page, 2);

  await page.reload();
  await atDram(page, 2);
  await expect(page.getByRole("heading", { name: "Balvenie 12" })).toBeVisible();

  await page.getByRole("link", { name: "Tasting verlassen" }).click();
  await page.reload();
  await page.getByRole("link", { name: "Weiter bei Probe 2" }).click();
  await atDram(page, 2);
}

test("the guide leads through every Dram to the Favourite, which the list then shows", async ({ page }) => {
  await aSuggestedTasting(page);
  await walkToTheSecondDramAndComeBack(page);
  await page.getByRole("link", { name: "Weiter zu Probe 3" }).click();
  await atDram(page, 3);
  await expect(page.getByRole("heading", { name: "Ardbeg 10" })).toBeVisible();
  await page.getByRole("link", { name: "Zum Favoriten" }).click();

  await expect(page.getByRole("heading", { name: "Welcher war euer Favorit?" })).toBeVisible();
  await page.getByRole("radio", { name: /Balvenie 12/u }).check();
  await page.getByRole("button", { name: "Favorit festhalten" }).click();

  await expect(page.getByText("Schön war’s.")).toBeVisible();
  await expect(page.getByRole("region", { name: "Favorit des Abends" })).toContainText("Balvenie 12");
  await expectTheOrder(page, inOurOrder, "Das habt ihr probiert");
  await expect(page.getByRole("link", { name: "Texte noch einmal lesen" })).toBeVisible();

  await page.getByRole("link", { name: "Zurück zu den Tastings" }).click();
  await expect(page.getByRole("region", { name: "Bisherige Abende" })).toContainText("Favorit: Balvenie 12");
});
