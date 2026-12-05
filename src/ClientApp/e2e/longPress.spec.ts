import { type Locator, devices } from "@playwright/test";
import { addABottleByHand } from "./bottles";
import { removeEveryOwner } from "./database";
import { createTheFirstCabinet, registerTheFirstOwner } from "./onboarding";
import { expect, test } from "./test";

const { defaultBrowserType: _, ...pixel7 } = devices["Pixel 7"];
test.use(pixel7);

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
  await addABottleByHand(page, "Talisker 10", "Whisky");

  expect(await browserMenuOpensOn(page.getByRole("link", { name: /Talisker 10/u }))).toBe(false);
  expect(
    await browserMenuOpensOn(
      page.getByRole("navigation", { name: "Barschrank" }).getByRole("button", { name: "Flasche hinzufügen" }),
    ),
  ).toBe(false);

  await page.goto("/cabinets/new");
  expect(await browserMenuOpensOn(page.getByRole("textbox", { name: "Name" }))).toBe(true);
});
