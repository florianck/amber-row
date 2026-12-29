import { screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { renderWithProviders } from "../../../testing/renderWithProviders";
import { TastingNotFound } from "../TastingNotFound";

test("a Tasting that does not exist says so and leads home", async () => {
  renderWithProviders(<TastingNotFound />);

  expect(await screen.findByRole("heading", { level: 1, name: "Dieses Tasting gibt es nicht" })).toBeVisible();
  expect(screen.getByText("Vielleicht wurde es gelöscht, oder der Link ist unvollständig.")).toBeVisible();
  expect(screen.getByRole("link", { name: "Zur Startseite" })).toHaveAttribute("href", "/");
});
