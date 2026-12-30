import type { Page } from "@playwright/test";
import { claudeAnswers, claudeRequestCount } from "./anthropicStub";
import { addABottleThroughTheApi } from "./bottles";
import { useUpTheTastingAllowanceOfEveryOwner, useUpTheTastingBudget } from "./database";
import { createTheFirstCabinet, registerTheFirstOwner } from "./onboarding";
import { expect, test } from "./test";
import {
  aCabinetWithWhiskies,
  askForASuggestion,
  expectTheOrder,
  inOurOrder,
  leaveNoTastingCounters,
  openTheTastings,
  startCreating,
  startWithoutTastings,
  suggestedTitle,
} from "./tastings";

// The service worker passes /api through, and only without it can the page cut off an answer.
test.use({ serviceWorkers: "block" });

test.beforeEach(startWithoutTastings);

test.afterEach(leaveNoTastingCounters);

const byAge = ["Ardbeg 10", "Balvenie 12", "Clynelish 14"];
const perOwner = 10;
const wish = "Mein Bruder mag es mild.";

async function openTheForm(page: Page) {
  await aCabinetWithWhiskies(page);
  await openTheTastings(page);
  await startCreating(page);
}

const suggestButton = (page: Page) => page.getByRole("button", { name: "Tasting vorschlagen" });

async function makeItByHand(page: Page) {
  await page.getByRole("link", { name: /selbst zusammenstellen/iu }).click();
  for (const name of byAge) {
    await page.getByRole("checkbox", { name: new RegExp(`^${name}`, "u") }).check();
  }
  await page.getByRole("button", { name: "Tasting anlegen" }).click();
  await expect(page.getByText("Von Hand zusammengestellt")).toBeVisible();
  await expectTheOrder(page, byAge);
}

async function expectARefusedAnswer(page: Page) {
  await claudeAnswers("tasting-wrong-count");
  await page.getByRole("textbox", { name: "Wunsch für den Abend (optional)" }).fill(wish);
  await suggestButton(page).click();
  await expect(page.getByText("Das hat gerade nicht geklappt. Dein Kontingent bleibt unberührt.")).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Wunsch für den Abend (optional)" })).toHaveValue(wish);
  await expect(page.getByText(`Noch ${perOwner.toString()} von ${perOwner.toString()} Vorschlägen`)).toBeVisible();
}

test("an answer our rules refuse costs no Allowance, and trying again succeeds", async ({ page }) => {
  await openTheForm(page);
  await page.getByRole("group", { name: "Wie viele Flaschen?" }).getByRole("radio", { name: "3" }).check();
  await expectARefusedAnswer(page);

  await claudeAnswers("tasting-suggested");
  await page.getByRole("button", { name: "Erneut versuchen" }).click();

  await expect(page.getByRole("heading", { name: suggestedTitle })).toBeVisible();
  await expectTheOrder(page, inOurOrder);
});

test("after a failed suggestion the Member sets the Tasting by hand", async ({ page }) => {
  await openTheForm(page);
  await expectARefusedAnswer(page);

  await makeItByHand(page);
  await expect(page.getByRole("heading", { level: 1, name: "Whisky-Tasting" })).toBeVisible();
});

test("a used-up Allowance leaves only the way by hand", async ({ page }) => {
  await aCabinetWithWhiskies(page);
  await useUpTheTastingAllowanceOfEveryOwner(perOwner);
  await openTheTastings(page);
  await startCreating(page);

  await expect(page.getByText(/^Deine Tasting-Vorschläge für .+ sind aufgebraucht – ab 1\./u)).toBeVisible();
  await expect(suggestButton(page)).toHaveCount(0);
  await makeItByHand(page);
});

test("an Allowance used up while the form is open is refused without asking Claude", async ({ page }) => {
  await openTheForm(page);
  await expect(suggestButton(page)).toBeVisible();
  await useUpTheTastingAllowanceOfEveryOwner(perOwner);
  const askedBefore = await claudeRequestCount();

  await suggestButton(page).click();

  await expect(page.getByText(/^Deine Tasting-Vorschläge für .+ sind aufgebraucht/u)).toBeVisible();
  await expect(suggestButton(page)).toHaveCount(0);
  expect(await claudeRequestCount()).toBe(askedBefore);
});

test("a used-up Budget says so and spares the Owner's own Allowance", async ({ page }) => {
  await aCabinetWithWhiskies(page);
  await useUpTheTastingBudget();
  await openTheTastings(page);
  await startCreating(page);
  const askedBefore = await claudeRequestCount();

  await askForASuggestion(page);

  await expect(page.getByText(/^Die Tasting-Vorschläge aller Besitzer für .+ sind aufgebraucht/u)).toBeVisible();
  await expect(page.getByText("Dein eigenes Kontingent bleibt unberührt.")).toBeVisible();
  expect(await claudeRequestCount()).toBe(askedBefore);
  await makeItByHand(page);
});

test("with a single Whisky there is nothing to suggest yet", async ({ page }) => {
  await registerTheFirstOwner(page);
  await createTheFirstCabinet(page, "Zuhause");
  const cabinet = new URL(page.url()).pathname.split("/").at(-1) ?? "";
  await addABottleThroughTheApi(page, cabinet, { name: "Ardbeg 10", spiritCategory: "whisky" });
  await page.reload();
  await openTheTastings(page);
  await startCreating(page);

  await expect(page.getByRole("heading", { name: "Dafür braucht es zwei Whiskys" })).toBeVisible();
  await expect(page.getByText("In diesem Barschrank steht erst ein passender Whisky.")).toBeVisible();
  await expect(suggestButton(page)).toHaveCount(0);
});

test("a connection lost while waiting leads to the list, where the Tasting is, without a retry", async ({ page }) => {
  await openTheForm(page);
  await page.route("**/tastings/suggested", async (route) => {
    await route.fetch();
    await route.abort("connectionreset");
  });
  const askedBefore = await claudeRequestCount();

  await askForASuggestion(page);

  await expect(page.getByText("Die Verbindung war kurz weg.")).toBeVisible();
  await expect(page.getByRole("button", { name: /Erneut versuchen|Tasting vorschlagen/u })).toHaveCount(0);
  await page.getByRole("link", { name: "In der Liste nachsehen" }).click();
  await expect(page.getByRole("region", { name: "Geplant" })).toContainText(suggestedTitle);
  expect(await claudeRequestCount()).toBe(askedBefore + 1);
});
