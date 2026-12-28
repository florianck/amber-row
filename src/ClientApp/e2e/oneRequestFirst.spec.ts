import type { Page } from "@playwright/test";
import { addABottleByHand } from "./bottles";
import { removeEveryOwner } from "./database";
import { createTheFirstCabinet, registerTheFirstOwner } from "./onboarding";
import { expect, test } from "./test";

// The service worker passes /api through, and only without it does the page's routing see every request.
test.use({ serviceWorkers: "block" });

test.beforeEach(async () => {
  await removeEveryOwner();
});

async function watchTheApi(page: Page) {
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

async function leaveAndReturn(page: Page) {
  await page.evaluate(() => {
    let visibility = "hidden";
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => visibility });
    document.dispatchEvent(new Event("visibilitychange", { bubbles: true }));
    visibility = "visible";
    document.dispatchEvent(new Event("visibilitychange", { bubbles: true }));
  });
}

async function anOwnerWithABottle(page: Page) {
  await registerTheFirstOwner(page);
  await createTheFirstCabinet(page, "Zuhause");
  await addABottleByHand(page, "Talisker 10", "Whisky");
}

test("a signed-out start sends one API request before any other", async ({ page }) => {
  const api = await watchTheApi(page);

  await page.goto("/");

  await expect(page.getByText("Schema")).toBeVisible();
  await expect.poll(() => api.asked.toSorted()).toEqual(["/api/auth/me", "/api/error-reporting", "/api/status"]);
  expect(api.asked[0]).toBe("/api/auth/me");
  expect(api.startedTooEarly).toEqual([]);
});

test("a signed-in start sends one API request before any other", async ({ page }) => {
  await anOwnerWithABottle(page);
  const api = await watchTheApi(page);

  await page.goto("/");

  await expect(page.getByRole("link", { name: /Talisker 10/u })).toBeVisible();
  await expect.poll(() => api.asked).toContain("/api/error-reporting");
  expect(api.asked[0]).toBe("/api/auth/me");
  expect(api.asked).not.toContain("/api/status");
  expect(api.startedTooEarly).toEqual([]);
});

test("a Guest Menu starts with one API request", async ({ page }) => {
  const api = await watchTheApi(page);

  await page.goto("/menu/3f6c1d2e-8b4a-4c9e-9e44-1a2b3c4d5e6f");

  await expect(page.getByRole("heading", { level: 1, name: "Diese Karte gibt es nicht" })).toBeVisible();
  await expect.poll(() => api.asked).toHaveLength(2);
  expect(api.asked).toEqual(["/api/menus/3f6c1d2e-8b4a-4c9e-9e44-1a2b3c4d5e6f", "/api/error-reporting"]);
  expect(api.startedTooEarly).toEqual([]);
});

for (const [way, comeBack] of [
  ["to the app", leaveAndReturn],
  [
    "of the connection",
    async (page: Page) => {
      await page.context().setOffline(true);
      await page.context().setOffline(false);
    },
  ],
] as const) {
  test(`the return ${way} sends one API request before any other`, async ({ page }) => {
    await anOwnerWithABottle(page);
    // TanStack Query does not refetch what a Suspense screen loaded within the last second.
    await page.evaluate(
      () =>
        new Promise((resolve) => {
          setTimeout(resolve, 1100);
        }),
    );
    const api = await watchTheApi(page);

    await comeBack(page);

    await expect.poll(() => api.asked.length).toBeGreaterThan(1);
    expect(api.asked[0]).toBe("/api/auth/me");
    expect(api.startedTooEarly).toEqual([]);
  });
}
