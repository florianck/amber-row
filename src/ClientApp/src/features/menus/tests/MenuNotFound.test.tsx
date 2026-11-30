import { screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { renderWithProviders } from "../../../testing/renderWithProviders";
import { MenuNotFound } from "../MenuNotFound";

test("an unknown Menu is plainly not found, with no way into the app", async () => {
  renderWithProviders(<MenuNotFound />);

  expect(await screen.findByRole("heading", { level: 1, name: "Diese Karte gibt es nicht" })).toBeVisible();
  expect(screen.getByText("Vielleicht wurde der Barschrank gelöscht, oder der Link ist unvollständig.")).toBeVisible();
  expect(screen.queryByRole("link")).not.toBeInTheDocument();
});
