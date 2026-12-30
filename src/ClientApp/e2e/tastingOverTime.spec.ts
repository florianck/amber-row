import type { Page } from "@playwright/test";
import { createACabinetInvitation, joinZuhause, newOwnerInvitedBy, openSettingsOf } from "./members";
import { expect, test } from "./test";
import {
  aCabinetWithWhiskies,
  aSuggestedTasting,
  expectTheOrder,
  leaveNoTastingCounters,
  lineUpThroughTheApi,
  openTheTastings,
  startCreating,
  startWithoutTastings,
  suggestedTitle,
} from "./tastings";

test.beforeEach(startWithoutTastings);

test.afterEach(leaveNoTastingCounters);

const byAge = ["Ardbeg 10", "Balvenie 12", "Clynelish 14"];
const gone = "Nicht mehr im Barschrank";

async function send(page: Page, sent: { method: "PUT" | "DELETE"; address: string; body?: object }) {
  const { method, address, body } = sent;
  const status = await page.evaluate(
    async (request) => {
      const response = await fetch(request.address, {
        method: request.method,
        headers: { "Content-Type": "application/json" },
        body: request.body,
      });
      return response.status;
    },
    { method, address, body: body === undefined ? null : JSON.stringify(body) },
  );
  expect(status).toBeLessThan(300);
}

async function aTastingWhoseFirstBottleIsDeleted(page: Page, { completed }: { completed: boolean }) {
  const { cabinet, bottleIds } = await aCabinetWithWhiskies(page, ["Dalmore 15"]);
  const [ardbeg = "", balvenie = "", clynelish = ""] = bottleIds;
  const tasting = await lineUpThroughTheApi(page, cabinet, { bottleIds: [ardbeg, balvenie, clynelish] });
  if (completed) {
    await send(page, { method: "PUT", address: `/api/tastings/${tasting}/completion`, body: {} });
  }
  await send(page, { method: "DELETE", address: `/api/bottles/${ardbeg}` });
  await page.goto(`/tastings/${tasting}`);
  await expect(page.getByRole("heading", { level: 1, name: "Freitagabend" })).toBeVisible();
}

test("a past evening keeps a Bottle that was deleted since, without linking to it", async ({ page }) => {
  await aTastingWhoseFirstBottleIsDeleted(page, { completed: true });

  await expectTheOrder(page, byAge, "Das habt ihr probiert");
  await expect(page.getByRole("link", { name: "Balvenie 12" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Ardbeg 10" })).toHaveCount(0);
  await expect(page.getByText(gone)).toHaveCount(0);

  await page.getByRole("link", { name: "Texte noch einmal lesen" }).click();
  await expect(page.getByRole("heading", { name: "Ardbeg 10" })).toBeVisible();
});

test("a planned Tasting shows a deleted Bottle, which the Member swaps for another", async ({ page }) => {
  await aTastingWhoseFirstBottleIsDeleted(page, { completed: false });
  await expect(page.getByText(gone)).toBeVisible();

  await page.getByRole("link", { name: "Austauschen" }).click();
  await page.getByRole("button", { name: "Ardbeg 10 austauschen" }).click();
  await page
    .getByRole("dialog", { name: "Flasche auswählen" })
    .getByRole("button", { name: /^Dalmore 15/u })
    .click();
  await page.getByRole("button", { name: "Speichern" }).click();

  await expectTheOrder(page, ["Dalmore 15", "Balvenie 12", "Clynelish 14"]);
  await expect(page.getByText(gone)).toHaveCount(0);
});

const remaining = (page: Page, count: number) => page.getByText(`Noch ${count.toString()} von 10 Vorschlägen`);

test("a second Member shares the Tasting and keeps an Allowance of their own", async ({ page, browser }) => {
  await aSuggestedTasting(page);
  await page.goto("/");
  const anna = await newOwnerInvitedBy(page, browser, "anna");
  await openSettingsOf(page, "Zuhause");
  await joinZuhause(anna, await createACabinetInvitation(page));

  await openTheTastings(anna);
  await anna.getByRole("link", { name: new RegExp(suggestedTitle, "u") }).click();
  await anna.getByRole("link", { name: "Tasting starten" }).click();
  await anna.getByRole("link", { name: "Weiter zu Probe 2" }).click();
  await anna.getByRole("link", { name: "Weiter zu Probe 3" }).click();
  await anna.getByRole("link", { name: "Zum Favoriten" }).click();
  await anna.getByRole("radio", { name: /Balvenie 12/u }).check();
  await anna.getByRole("button", { name: "Favorit festhalten" }).click();
  await expect(anna.getByRole("region", { name: "Favorit des Abends" })).toContainText("Balvenie 12");
  await anna.getByRole("link", { name: "Zurück zu den Tastings" }).click();
  await startCreating(anna);
  await expect(remaining(anna, 10)).toBeVisible();

  await page.goto("/");
  await openTheTastings(page);
  await expect(page.getByRole("region", { name: "Bisherige Abende" })).toContainText("Favorit: Balvenie 12");
  await startCreating(page);
  await expect(remaining(page, 9)).toBeVisible();
  await anna.context().close();
});
