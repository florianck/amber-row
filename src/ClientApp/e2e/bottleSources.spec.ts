import type { Page } from "@playwright/test";
import { addABottleThroughTheApi } from "./bottles";
import { removeEveryOwner, seedProofs } from "./database";
import { createTheFirstCabinet, registerTheFirstOwner } from "./onboarding";
import { expect, expectAccessible, test } from "./test";

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

test.beforeEach(async () => {
  await removeEveryOwner();
});

const quote = "On the palate candied orange peel and dried figs before a gentle spice";

async function aBottleWithProofs(page: Page) {
  await registerTheFirstOwner(page);
  await createTheFirstCabinet(page, "Zuhause");
  const cabinetId = new URL(page.url()).pathname.split("/").at(-1) ?? "";
  const bottleId = await addABottleThroughTheApi(page, cabinetId, {
    name: "Metaxa 12 Sterne",
    spiritCategory: "brandy-and-cognac",
    alcoholByVolume: 40,
    texts: [{ language: "de", palate: "Orangenschale, Trockenfrüchte" }],
  });
  await seedProofs(bottleId, [
    { field: "AlcoholByVolume", kind: "Label", quote: "40% vol" },
    { field: "Palate", kind: "Web", quote, url: "https://example.com/metaxa-12" },
  ]);
  return { cabinetId, bottleId };
}

test("a Member reads a Bottle's sources and closes them by touch, keyboard and going back", async ({ page }) => {
  const { bottleId } = await aBottleWithProofs(page);
  await page.goto(`/bottles/${bottleId}`);
  const open = page.getByRole("button", { name: "Quellen anzeigen" });
  const sheet = page.getByRole("dialog", { name: "Quellen" });

  await open.tap();
  await expect(sheet.getByText("2 belegt · 2 ohne Beleg")).toBeVisible();
  await expect(sheet.getByText(`„${quote}“`)).toBeVisible();
  const source = sheet.getByRole("link", { name: "Quelle für Gaumen bei example.com öffnen" });
  await expect(source).toHaveAttribute("href", /^https:\/\/example\.com\/metaxa-12#:~:text=On%20the%20palate,/u);
  await expectAccessible(page);

  // The whole row is the link: a tap on the quote opens the source in a new tab that knows nothing of this one.
  await page.context().route("https://example.com/**", (route) => route.fulfill({ body: "the source" }));
  const opening = page.waitForEvent("popup");
  const quoted = await sheet.getByText(`„${quote}“`).boundingBox();
  await page.touchscreen.tap((quoted?.x ?? 0) + 10, (quoted?.y ?? 0) + 10);
  const popup = await opening;
  const told = await popup.evaluate<[boolean, string]>(() => [window.opener === null, document.referrer]);
  expect(told).toEqual([true, ""]);
  await popup.close();

  await sheet.getByRole("button", { name: "Quellen schließen" }).tap();
  await expect(sheet).toHaveCount(0);

  await open.focus();
  await page.keyboard.press("Enter");
  await expect(sheet).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(sheet).toHaveCount(0);
  await expect(open).toBeFocused();

  await open.tap();
  await expect(sheet).toBeVisible();
  await page.goBack();
  await expect(sheet).toHaveCount(0);
  await expect(page).toHaveURL(new RegExp(`/bottles/${bottleId}$`, "u"));

  await page.context().setOffline(true);
  await open.tap();
  await expect(source).toBeVisible();
  await page.context().setOffline(false);
});

test("a Guest's Menu offers no sources and is sent none", async ({ page, browser }) => {
  const { cabinetId, bottleId } = await aBottleWithProofs(page);
  const guest = await browser.newContext();
  const guestPage = await guest.newPage();

  for (const path of [`/menu/${cabinetId}`, `/menu/${cabinetId}/${bottleId}`]) {
    const answered = guestPage.waitForResponse(
      (response) => new URL(response.url()).pathname === `/api/menus/${cabinetId}`,
    );
    await guestPage.goto(path);
    const body = await (await answered).text();
    expect(body).toContain("Metaxa 12 Sterne");
    expect(body).not.toContain("palate candied");
    expect(body).not.toContain("example.com");
    expect(body).not.toContain("proofs");
    await expect(guestPage.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(guestPage.getByRole("button", { name: "Quellen anzeigen" })).toHaveCount(0);
  }
  await guest.close();
});
