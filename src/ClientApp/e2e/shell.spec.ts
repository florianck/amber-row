import { expect, test } from "./test";

const buildVersion = process.env.BUILD_VERSION ?? "local";

test("the shell shows the running build version and the database schema", async ({ page }) => {
  await page.goto("/");

  await expect(page.getByRole("heading", { name: "Amber Row" })).toBeVisible();
  await expect(page.getByText(buildVersion, { exact: true })).toBeVisible();
  await expect(page.getByText(/^\d{14}_\w+$/u)).toBeVisible();
});
