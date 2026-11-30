import { screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { renderWithProviders } from "../../../testing/renderWithProviders";
import { EmptyCabinet } from "../EmptyCabinet";

test("an empty Cabinet offers one way forward: adding the first Bottle", async () => {
  renderWithProviders(<EmptyCabinet />);

  expect(await screen.findByRole("heading", { name: "Noch keine Flaschen" })).toBeVisible();
  expect(screen.getByText("Fotografiere eine Flasche, Amber Row füllt die Angaben für dich aus.")).toBeVisible();
  expect(screen.getByRole("link", { name: "Erste Flasche hinzufügen" })).toHaveAttribute("href", "/bottles/new");
  expect(screen.getAllByRole("link")).toHaveLength(1);
});
