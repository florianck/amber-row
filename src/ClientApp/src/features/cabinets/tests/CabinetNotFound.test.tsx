import { screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { renderWithProviders } from "../../../testing/renderWithProviders";
import { CabinetNotFound } from "../CabinetNotFound";

test("a Cabinet that is not there says so and leads to the start page", async () => {
  renderWithProviders(<CabinetNotFound />);

  expect(await screen.findByRole("heading", { level: 1, name: "Diesen Barschrank gibt es nicht" })).toBeVisible();
  expect(screen.getByText("Vielleicht wurde er gelöscht, oder der Link ist unvollständig.")).toBeVisible();
  expect(screen.getByRole("link", { name: "Zur Startseite" })).toHaveAttribute("href", "/");
});
