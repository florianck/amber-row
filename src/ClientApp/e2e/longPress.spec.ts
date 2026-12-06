import type { Locator } from "@playwright/test";
import { addABottleThroughTheApi } from "./bottles";
import { removeEveryOwner } from "./database";
import { createTheFirstCabinet, registerTheFirstOwner } from "./onboarding";
import { expect, test } from "./test";

test.beforeEach(async () => {
  await removeEveryOwner();
});

const browserMenuOpensOn = (target: Locator) =>
  target.evaluate((element) =>
    element.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true })),
  );

test("a long press on a Bottle or a button opens no browser menu, but text fields keep theirs", async ({ page }) => {
  await registerTheFirstOwner(page);
  await createTheFirstCabinet(page, "Zuhause");
  const cabinetId = new URL(page.url()).pathname.split("/").at(-1) ?? "";
  await addABottleThroughTheApi(page, cabinetId, { name: "Talisker 10", spiritCategory: "whisky" });
  await page.reload();

  expect(await browserMenuOpensOn(page.getByRole("link", { name: /Talisker 10/u }))).toBe(false);
  expect(
    await browserMenuOpensOn(
      page.getByRole("navigation", { name: "Barschrank" }).getByRole("button", { name: "Flasche hinzufügen" }),
    ),
  ).toBe(false);

  await page.goto("/cabinets/new");
  expect(await browserMenuOpensOn(page.getByRole("textbox", { name: "Name" }))).toBe(true);
});
