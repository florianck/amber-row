import { screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { renderWithProviders } from "../../../testing/renderWithProviders";
import { Landing } from "../Landing";

test("a signed-out visitor learns what Amber Row is and how to get in", async () => {
  renderWithProviders(<Landing footer={<p>Version 1.4.0</p>} />);

  expect(await screen.findByRole("heading", { level: 1, name: "Amber Row" })).toBeVisible();
  expect(screen.getByText("Deine Hausbar")).toBeVisible();
  expect(screen.getByText(/zeig deinen Gästen eine Karte/u)).toBeVisible();
  expect(screen.getByRole("link", { name: "Konto erstellen" })).toHaveAttribute("href", "/sign-up");
  expect(screen.getByRole("link", { name: "Anmelden" })).toHaveAttribute("href", "/sign-in");
  expect(screen.getByText("Version 1.4.0")).toBeVisible();
});
