import { screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { renderWithProviders } from "../../../testing/renderWithProviders";
import { BottleNotFound } from "../BottleNotFound";

test("a Bottle that does not exist says so and leads home", async () => {
  renderWithProviders(<BottleNotFound />);

  expect(await screen.findByRole("heading", { level: 1, name: "Diese Flasche gibt es nicht" })).toBeVisible();
  expect(screen.getByText("Vielleicht wurde sie gelöscht, oder der Link ist unvollständig.")).toBeVisible();
  expect(screen.getByRole("link", { name: "Zur Startseite" })).toHaveAttribute("href", "/");
});
