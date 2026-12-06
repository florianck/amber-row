import { screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { renderWithProviders } from "../../testing/renderWithProviders";
import { AppLoading } from "../app-loading";

test("while the first screen loads, the app shows its name and that it is loading", async () => {
  renderWithProviders(<AppLoading />);

  expect(await screen.findByText("Amber Row")).toBeVisible();
  expect(screen.getByRole("progressbar", { name: "Wird geladen" })).toBeInTheDocument();
});
