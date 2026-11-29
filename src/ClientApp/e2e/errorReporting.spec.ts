import { expect, test } from "./test";

test("without a Sentry DSN the app talks only to its own origin", async ({ page, baseURL }) => {
  const origins = new Set<string>();
  page.on("request", (request) => {
    origins.add(new URL(request.url()).origin);
  });
  const settings = page.waitForResponse("**/api/error-reporting");

  await page.goto("/");

  expect(await (await settings).json()).toMatchObject({ dsn: null });
  await expect(page.getByRole("heading", { name: "Amber Row" })).toBeVisible();
  expect([...origins]).toEqual([new URL(baseURL ?? "").origin]);
});
