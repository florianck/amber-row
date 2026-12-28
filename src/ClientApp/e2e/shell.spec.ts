import { expect, test } from "./test";

const buildVersion = process.env.BUILD_VERSION ?? "local";

test("the shell shows the running build version and the database schema", async ({ page }) => {
  await page.goto("/");

  await expect(page.getByRole("heading", { name: "Amber Row" })).toBeVisible();
  await expect(page.getByText(buildVersion, { exact: true })).toBeVisible();
  await expect(page.getByText(/^\d{14}_\w+$/u)).toBeVisible();
});

test("before the server has answered, the app already shows its name and that it is loading", async ({ page }) => {
  let answer: (() => void) | undefined;
  const answered = new Promise<void>((resolve) => {
    answer = resolve;
  });
  await page.route("**/api/**", async (route) => {
    await answered;
    await route.continue();
  });

  await page.goto("/");

  await expect(page.getByText("Amber Row")).toBeVisible();
  await expect(page.getByRole("progressbar", { name: "Wird geladen" })).toBeVisible();
  answer?.();
  await expect(page.getByRole("heading", { name: "Amber Row" })).toBeVisible();
  await expect(page.getByRole("progressbar")).toHaveCount(0);
  await page.unrouteAll({ behavior: "wait" });
});

test("the app asks every crawler to stay away", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Amber Row" })).toBeVisible();

  const robots = await page.request.get("/robots.txt");

  expect(await robots.text()).toBe("User-agent: *\nDisallow: /\n");
  expect(robots.headers()["x-robots-tag"]).toBe("noindex");
});
