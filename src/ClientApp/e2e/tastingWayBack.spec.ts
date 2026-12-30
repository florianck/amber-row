import type { Page } from "@playwright/test";
import { expect, test } from "./test";
import {
  aSuggestedTasting,
  leaveNoTastingCounters,
  startCreating,
  startWithoutTastings,
  suggestedTitle,
} from "./tastings";

test.beforeEach(startWithoutTastings);

test.afterEach(leaveNoTastingCounters);

const heading = (page: Page, name: string) => page.getByRole("heading", { level: 1, name, exact: true });

test("Back leads from a fresh suggestion and from creation to the list, never into the form or the guide", async ({
  page,
}) => {
  await aSuggestedTasting(page);

  await page.goBack();
  await expect(heading(page, "Whisky-Tastings")).toBeVisible();
  await startCreating(page);
  await page.goBack();
  await expect(heading(page, "Whisky-Tastings")).toBeVisible();

  await page.getByRole("link", { name: new RegExp(suggestedTitle, "u") }).click();
  await page.getByRole("link", { name: "Tasting starten" }).click();
  await page.getByRole("link", { name: "Weiter zu Probe 2" }).click();
  await page.getByRole("link", { name: "Weiter zu Probe 3" }).click();
  await expect(page.getByText("Probe 3 von 3", { exact: true })).toBeVisible();

  await page.goBack();
  await expect(page.getByText("Probe 2 von 3", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Tasting verlassen" }).click();
  await expect(page.getByRole("heading", { name: suggestedTitle })).toBeVisible();
  await page.goBack();
  await expect(heading(page, "Whisky-Tastings")).toBeVisible();
});
