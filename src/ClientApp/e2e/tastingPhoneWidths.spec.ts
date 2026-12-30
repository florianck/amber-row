import type { Page } from "@playwright/test";
import { claudeAnswers } from "./anthropicStub";
import { addABottleThroughTheApi } from "./bottles";
import { useUpTheTastingAllowanceOfEveryOwner } from "./database";
import { createTheFirstCabinet, registerTheFirstOwner } from "./onboarding";
import { expectNoSidewaysScrolling, phone } from "./phones";
import { expect, expectAccessible, test } from "./test";
import { leaveNoTastingCounters, lineUpThroughTheApi, startWithoutTastings } from "./tastings";

// The service worker passes /api through, and only without it can the page hold back an answer.
test.use({ viewport: phone, serviceWorkers: "block" });

test.beforeEach(startWithoutTastings);

test.afterEach(leaveNoTastingCounters);

const longWord = "Wohnzimmerwhiskyabendmitdenaltennachbarn";
const longNames = ["Ardbeg", "Balvenie", "Clynelish", "Dalmore"].map(
  (distillery) => `${distillery}-Family-Cask-1959-Single-Cask-No-3227-Bottled-For-The-Society-Of-Very-Long-Names`,
);

async function aCabinetWithLongNamedWhiskies(page: Page, count: number) {
  await registerTheFirstOwner(page);
  await createTheFirstCabinet(page, "Wohnzimmerbarschrankmitglastürenimkeller");
  const cabinet = new URL(page.url()).pathname.split("/").at(-1) ?? "";
  const bottleIds: string[] = [];
  for (const name of longNames.slice(0, count)) {
    const bottle = {
      name,
      spiritCategory: "whisky",
      style: "Single-Highland-Malt-Scotch-Whisky-From-Oloroso-Sherry-Butts",
      ageInYears: 100,
      alcoholByVolume: 100,
    };
    bottleIds.push(await addABottleThroughTheApi(page, cabinet, bottle));
  }
  await page.reload();
  return { cabinet, bottleIds };
}

async function check(page: Page, screen: string) {
  await expectNoSidewaysScrolling(page, screen);
  await expectAccessible(page);
}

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

test("a single Whisky and a used-up Allowance fit the narrowest phones", async ({ page }) => {
  const { cabinet } = await aCabinetWithLongNamedWhiskies(page, 1);
  await page.goto(`/tastings/new?cabinet=${cabinet}`);
  await expect(page.getByRole("heading", { name: "Dafür braucht es zwei Whiskys" })).toBeVisible();
  await check(page, "too few Whiskies");

  await addABottleThroughTheApi(page, cabinet, { name: longWord, spiritCategory: "whisky" });
  await useUpTheTastingAllowanceOfEveryOwner(10);
  await page.reload();
  await expect(page.getByText(/sind aufgebraucht/u)).toBeVisible();
  await check(page, "the used-up form");
});

async function walkThroughCreation(page: Page) {
  await page.getByRole("link", { name: /^Whisky-Tasting/u }).click();
  await expect(page.getByRole("heading", { name: "Heute kommen Freunde?" })).toBeVisible();
  await check(page, "the empty list");

  await page.getByRole("link", { name: "Neues Whisky-Tasting" }).click();
  const wish = page.getByRole("textbox", { name: "Wunsch für den Abend (optional)" });
  await wish.fill(longWord.repeat(4));
  await check(page, "the create form");

  await claudeAnswers("tasting-wrong-count");
  const answer = await holdBackTheSuggestion(page);
  await page.getByRole("button", { name: "Tasting vorschlagen" }).click();
  await expect(page.getByRole("heading", { name: "Dein Abend wird zusammengestellt …" })).toBeVisible();
  await check(page, "the waiting state");
  answer();
  await expect(page.getByRole("button", { name: "Erneut versuchen" })).toBeVisible();
  await check(page, "the failed suggestion");

  await page.getByRole("link", { name: /selbst zusammenstellen/iu }).click();
  await page.getByRole("textbox", { name: "Titel" }).fill(longWord);
  for (const box of await page.getByRole("checkbox").all()) {
    await box.check();
  }
  await check(page, "the by-hand form");
  await page.getByRole("button", { name: "Tasting anlegen" }).click();
  await expect(page.getByRole("heading", { level: 1, name: longWord })).toBeVisible();
  await check(page, "the planned Tasting");
}

test("every screen up to a planned Tasting fits the narrowest phones with very long names", async ({ page }) => {
  await aCabinetWithLongNamedWhiskies(page, 3);
  await check(page, "the Cabinet with the entry card");

  await walkThroughCreation(page);

  await expect(page.getByText("Von Hand zusammengestellt")).toBeVisible();
});

async function walkThroughTheEvening(page: Page) {
  await page.getByRole("link", { name: "Tasting starten" }).click();
  await expect(page.getByText("Probe 1 von 3", { exact: true })).toBeVisible();
  await check(page, "the guide");
  await page.getByRole("link", { name: "Weiter zu Probe 2" }).click();
  await page.getByRole("link", { name: "Weiter zu Probe 3" }).click();
  await page.getByRole("link", { name: "Zum Favoriten" }).click();
  await expect(page.getByRole("heading", { name: "Welcher war euer Favorit?" })).toBeVisible();
  await check(page, "the Favourite question");
  await page.getByRole("radio").first().check();
  await page.getByRole("button", { name: "Favorit festhalten" }).click();
  await expect(page.getByRole("region", { name: "Favorit des Abends" })).toBeVisible();
  await check(page, "the look back");
  await page.getByRole("link", { name: "Zurück zu den Tastings" }).click();
  await expect(page.getByRole("region", { name: "Bisherige Abende" })).toBeVisible();
  await check(page, "the list with a past evening");
}

test("the editor, the guide and the evenings after it fit the narrowest phones", async ({ page }) => {
  const { cabinet, bottleIds } = await aCabinetWithLongNamedWhiskies(page, 4);
  const tasting = await lineUpThroughTheApi(page, cabinet, { bottleIds: bottleIds.slice(0, 3), title: longWord });
  await page.goto(`/tastings/${tasting}`);

  await page.getByRole("link", { name: "Flaschen und Reihenfolge ändern" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Flaschen und Reihenfolge" })).toBeVisible();
  await check(page, "the line-up editor");
  await page.getByRole("button", { name: "Flasche hinzufügen" }).click();
  await expect(page.getByRole("dialog", { name: "Flasche auswählen" })).toBeVisible();
  await check(page, "the Bottle picker");
  await page.getByRole("button", { name: "Abbrechen" }).click();
  await page.goto(`/tastings/${tasting}`);

  await page.getByRole("button", { name: "Tasting löschen" }).click();
  await expect(page.getByRole("dialog", { name: "Tasting löschen?" })).toBeVisible();
  await check(page, "the delete sheet");
  await page.getByRole("button", { name: "Abbrechen" }).click();

  await walkThroughTheEvening(page);
});
