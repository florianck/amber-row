import type { Locator, Page } from "@playwright/test";
import { removeEveryOwner } from "./database";
import { createTheFirstCabinet, registerTheFirstOwner } from "./onboarding";
import { expect, test } from "./test";

test.use({
  viewport: { width: 390, height: 780 },
  hasTouch: true,
  isMobile: true,
  contextOptions: { reducedMotion: "no-preference" },
});

test.beforeEach(async () => {
  await removeEveryOwner();
});

async function openTheAddBottleSheet(page: Page): Promise<Locator> {
  await registerTheFirstOwner(page);
  await createTheFirstCabinet(page, "Zuhause");
  await page
    .getByRole("navigation", { name: "Barschrank" })
    .getByRole("button", { name: "Flasche hinzufügen" })
    .click();
  const sheet = page.getByRole("dialog", { name: "Flasche hinzufügen" });
  await expect(sheet).toBeInViewport({ ratio: 1 });
  return sheet;
}

async function topOf(sheet: Locator): Promise<number> {
  const box = await sheet.boundingBox();
  return box?.y ?? Number.NaN;
}

async function dragWithAFinger(
  page: Page,
  from: Locator,
  { by, inMilliseconds }: { by: number; inMilliseconds: number },
) {
  const box = await from.boundingBox();
  const x = (box?.x ?? 0) + (box?.width ?? 0) / 2;
  const y = (box?.y ?? 0) + (box?.height ?? 0) / 2;
  const steps = 20;
  const start = Date.now() / 1000;
  const at = (step: number) => start + (inMilliseconds * step) / steps / 1000;
  // Chromium dispatches these as real touch and pointer events, with the given timestamps, so the swipe velocity is under the test's control.
  const finger = await page.context().newCDPSession(page);
  await finger.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }], timestamp: at(0) });
  for (let step = 1; step <= steps; step += 1) {
    await finger.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x, y: y + (by * step) / steps }],
      timestamp: at(step),
    });
  }
  await finger.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [], timestamp: at(steps) });
  await finger.detach();
}

test("an Owner closes the add-bottle sheet by dragging it down", async ({ page }) => {
  const sheet = await openTheAddBottleSheet(page);

  await dragWithAFinger(page, sheet.getByRole("heading", { name: "Flasche hinzufügen" }), {
    by: 400,
    inMilliseconds: 1000,
  });

  await expect(sheet).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Noch keine Flaschen" })).toBeVisible();
});

test("a quick flick down closes the add-bottle sheet", async ({ page }) => {
  const sheet = await openTheAddBottleSheet(page);

  await dragWithAFinger(page, sheet.getByText("Ohne Foto fortfahren"), { by: 80, inMilliseconds: 60 });

  await expect(sheet).toHaveCount(0);
});

test("a short drag lets the add-bottle sheet spring back", async ({ page }) => {
  const sheet = await openTheAddBottleSheet(page);
  const restingTop = await topOf(sheet);

  await dragWithAFinger(page, sheet.getByRole("heading", { name: "Flasche hinzufügen" }), {
    by: 60,
    inMilliseconds: 1000,
  });

  await expect(sheet).toBeVisible();
  await expect.poll(() => topOf(sheet)).toBeCloseTo(restingTop, 0);
  await expect(sheet.getByRole("link", { name: /Ohne Foto fortfahren/u })).toBeVisible();
});

test("a sheet taller than the phone scrolls its content before it can be dragged down", async ({ page }) => {
  const sheet = await openTheAddBottleSheet(page);
  await page.setViewportSize({ width: 390, height: 280 });
  const option = sheet.getByText("Aus Fotos wählen");
  const scrolled = () => sheet.evaluate((element) => element.scrollTop);

  await dragWithAFinger(page, option, { by: -150, inMilliseconds: 1000 });
  await expect.poll(scrolled).toBeGreaterThan(60);
  const scrolledDown = await scrolled();

  await dragWithAFinger(page, option, { by: 40, inMilliseconds: 1000 });
  await expect.poll(scrolled).toBeLessThan(scrolledDown);
  await expect(sheet).toBeVisible();
});

test("a tap above the add-bottle sheet closes it", async ({ page }) => {
  const sheet = await openTheAddBottleSheet(page);

  await page.touchscreen.tap(195, 40);

  await expect(sheet).toHaveCount(0);
});
