import { screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { renderWithProviders } from "../../../testing/renderWithProviders";
import { TastingEntryCard } from "../TastingEntryCard";

test("the card leads to the Cabinet's Tastings without asking the server", async () => {
  const { queryClient } = renderWithProviders(<TastingEntryCard cabinetId="c1" />);

  const card = await screen.findByRole("link", { name: "Whisky-Tasting Ein Abend mit deinen eigenen Flaschen" });
  expect(card).toHaveAttribute("href", "/cabinets/c1/tastings");
  expect(queryClient.getQueryCache().getAll()).toEqual([]);
});
