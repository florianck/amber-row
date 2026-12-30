import type { Page } from "@playwright/test";
import { recordTheApi } from "./apiRequests";
import { addABottleThroughTheApi } from "./bottles";
import { removeEveryOwner } from "./database";
import { createTheFirstCabinet, registerTheFirstOwner } from "./onboarding";
import { expect, test } from "./test";

// The service worker passes /api through, and only without it does the page's routing see every request.
test.use({ serviceWorkers: "block" });

test.beforeEach(async () => {
  await removeEveryOwner();
});

function keptOnTheDevice(page: Page): Promise<string> {
  return page.evaluate(
    () =>
      new Promise<string>((resolve) => {
        const opening = indexedDB.open("amber-row");
        opening.addEventListener("success", () => {
          const reading = opening.result
            .transaction("offline-cache")
            .objectStore("offline-cache")
            .get("REACT_QUERY_OFFLINE_CACHE");
          reading.addEventListener("success", () => {
            resolve(String(reading.result ?? ""));
          });
        });
      }),
  );
}

async function aCabinetKeptOnTheDevice(page: Page) {
  await registerTheFirstOwner(page);
  await createTheFirstCabinet(page, "Zuhause");
  const cabinet = new URL(page.url()).pathname.split("/").at(-1) ?? "";
  const talisker = await addABottleThroughTheApi(page, cabinet, { name: "Talisker 10", spiritCategory: "whisky" });
  const metaxa = await addABottleThroughTheApi(page, cabinet, { name: "Metaxa 12", spiritCategory: "whisky" });
  await page.reload();
  await expect.poll(() => keptOnTheDevice(page)).toContain("Metaxa 12");
  return { cabinet, talisker, metaxa };
}

async function leaveAndReturn(page: Page) {
  await page.evaluate(() => {
    let visibility = "hidden";
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => visibility });
    document.dispatchEvent(new Event("visibilitychange", { bubbles: true }));
    visibility = "visible";
    document.dispatchEvent(new Event("visibilitychange", { bubbles: true }));
  });
}

function controls(page: Page) {
  const bottomBar = page.getByRole("navigation", { name: "Barschrank" });
  return {
    bottle: (name: string) => page.getByRole("link", { name: new RegExp(name, "u") }),
    back: page.getByRole("link", { name: "Zurück zum Barschrank" }),
    bottlesTab: bottomBar.getByRole("link", { name: "Flaschen" }),
    menuTab: bottomBar.getByRole("link", { name: "Karte" }),
    heading: (name: string) => page.getByRole("heading", { level: 1, name }),
    tastingCard: page.getByRole("link", { name: /^Whisky-Tasting/u }),
    toCabinet: page.getByRole("link", { name: "Zurück zum Barschrank" }),
    edit: page.getByRole("link", { name: "Bearbeiten" }),
    name: page.getByRole("textbox", { name: "Name", exact: true }),
    save: page.getByRole("button", { name: "Speichern" }),
  };
}

type Walk = ReturnType<typeof controls> & { page: Page; api: ReturnType<typeof recordTheApi> };

interface Ids {
  cabinet: string;
  talisker: string;
  metaxa: string;
}

async function startAndOpenBottles({ page, api, ...screen }: Walk, { cabinet, talisker, metaxa }: Ids) {
  await page.reload();
  await expect(screen.bottle("Talisker 10")).toBeVisible();
  const start = await api.step();
  expect(start[0]).toBe("GET /api/auth/me");
  expect(start.toSorted()).toEqual(["GET /api/auth/me", "GET /api/cabinets", `GET /api/cabinets/${cabinet}/bottles`]);

  await api.tap(screen.bottle("Talisker 10"));
  await expect(screen.heading("Talisker 10")).toBeVisible();
  expect(await api.step()).toEqual([`GET /api/bottles/${talisker}`]);
  await api.tap(screen.back);
  await expect(screen.heading("Zuhause")).toBeVisible();
  expect(await api.step()).toEqual([]);
  await api.tap(screen.bottle("Metaxa 12"));
  await expect(screen.heading("Metaxa 12")).toBeVisible();
  expect(await api.step()).toEqual([`GET /api/bottles/${metaxa}`]);
  expect(api.all().length).toBeLessThanOrEqual(5);
  await api.tap(screen.back);
  expect(await api.step()).toEqual([]);
}

async function tapTheTabs({ page, api, ...screen }: Walk, { cabinet }: Ids) {
  await api.tap(screen.tastingCard);
  await expect(page.getByRole("heading", { name: "Heute kommen Freunde?" })).toBeVisible();
  expect(await api.step()).toEqual([`GET /api/cabinets/${cabinet}/tastings`]);
  await api.tap(screen.toCabinet);
  await expect(screen.bottle("Talisker 10")).toBeVisible();
  expect(await api.step()).toEqual([]);

  await api.tap(screen.menuTab);
  await expect(page.getByRole("link", { name: /Als Gast ansehen/u })).toBeVisible();
  expect((await api.step()).toSorted()).toEqual([`GET /api/menus/${cabinet}`, `GET /api/menus/${cabinet}/link`]);
  await page.clock.fastForward("00:06");
  await api.tap(screen.menuTab);
  expect(await api.step()).toEqual([`GET /api/menus/${cabinet}`]);
  await api.tap(screen.bottlesTab);
  await expect(screen.bottle("Talisker 10")).toBeVisible();
  expect(await api.step()).toEqual([`GET /api/cabinets/${cabinet}/bottles`]);
  await page.clock.fastForward("00:06");
  await api.tap(screen.bottlesTab);
  expect(await api.step()).toEqual([`GET /api/cabinets/${cabinet}/bottles`]);
}

async function saveABottleAndReturn({ page, api, ...screen }: Walk, { cabinet, talisker }: Ids) {
  await page.clock.fastForward("00:06");
  await api.tap(screen.bottle("Talisker 10"));
  await expect(screen.heading("Talisker 10")).toBeVisible();
  expect(await api.step()).toEqual([`GET /api/bottles/${talisker}`]);
  await api.tap(screen.edit);
  await expect(screen.name).toHaveValue("Talisker 10");
  expect(await api.step()).toEqual(["GET /api/autofill/allowance"]);
  await screen.name.fill("Talisker 18");
  await api.tap(screen.save);
  await expect(screen.heading("Talisker 18")).toBeVisible();
  expect(await api.step()).toEqual([`PATCH /api/bottles/${talisker}`]);
  await api.tap(screen.back);
  await expect(screen.bottle("Talisker 18")).toBeVisible();
  expect(await api.step()).toEqual([`GET /api/cabinets/${cabinet}/bottles`]);

  await page.clock.fastForward("00:31");
  await leaveAndReturn(page);
  expect(await api.step()).toEqual([`GET /api/cabinets/${cabinet}/bottles`]);
}

test("a walk through the app asks only for what a tap opens or a change made outdated", async ({ page }) => {
  await page.clock.install();
  const ids = await aCabinetKeptOnTheDevice(page);
  const walk = { page, api: recordTheApi(page), ...controls(page) };

  await startAndOpenBottles(walk, ids);
  await tapTheTabs(walk, ids);
  await saveABottleAndReturn(walk, ids);

  expect(walk.api.all().length).toBeLessThanOrEqual(35);
  expect(walk.api.all().filter((request) => request === "GET /api/auth/me")).toHaveLength(1);
});

async function watchTheStart(page: Page) {
  const asked: string[] = [];
  const startedTooEarly: string[] = [];
  let answered = false;
  await page.route("**/api/**", async (route) => {
    const { pathname } = new URL(route.request().url());
    asked.push(pathname);
    if (asked.length > 1) {
      if (!answered) {
        startedTooEarly.push(pathname);
      }
      await route.continue();
      return;
    }
    const response = await route.fetch();
    // Long enough for a second request to show up if the app does not wait for this answer.
    await new Promise((resolve) => {
      setTimeout(resolve, 500);
    });
    answered = true;
    await route.fulfill({ response });
  });
  return { asked, startedTooEarly };
}

test("a signed-out start sends one API request before any other", async ({ page }) => {
  const api = await watchTheStart(page);

  await page.goto("/");

  await expect(page.getByText("Schema")).toBeVisible();
  await expect.poll(() => api.asked.toSorted()).toEqual(["/api/auth/me", "/api/error-reporting", "/api/status"]);
  expect(api.asked[0]).toBe("/api/auth/me");
  expect(api.startedTooEarly).toEqual([]);
});

test("a signed-in start sends one API request before any other", async ({ page }) => {
  await aCabinetKeptOnTheDevice(page);
  const api = await watchTheStart(page);

  await page.goto("/");

  await expect(page.getByRole("link", { name: /Talisker 10/u })).toBeVisible();
  await expect.poll(() => api.asked).toContain("/api/error-reporting");
  expect(api.asked[0]).toBe("/api/auth/me");
  expect(api.asked).not.toContain("/api/status");
  expect(api.startedTooEarly).toEqual([]);
});

test("a Guest Menu starts with one API request", async ({ page }) => {
  const api = await watchTheStart(page);

  await page.goto("/menu/3f6c1d2e-8b4a-4c9e-9e44-1a2b3c4d5e6f");

  await expect(page.getByRole("heading", { level: 1, name: "Diese Karte gibt es nicht" })).toBeVisible();
  await expect.poll(() => api.asked).toHaveLength(2);
  expect(api.asked).toEqual(["/api/menus/3f6c1d2e-8b4a-4c9e-9e44-1a2b3c4d5e6f", "/api/error-reporting"]);
  expect(api.startedTooEarly).toEqual([]);
});
