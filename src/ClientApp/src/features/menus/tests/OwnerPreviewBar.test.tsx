import { screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { renderWithProviders } from "../../../testing/renderWithProviders";
import { OwnerPreviewBar } from "../OwnerPreviewBar";

test("the preview bar names itself and links back to the Cabinet's Karte tab", async () => {
  renderWithProviders(<OwnerPreviewBar cabinetId="c1" />, { path: "/menu/c1?preview=true" });

  const back = await screen.findByRole("link", { name: "Zurück zum Barschrank" });
  expect(back).toHaveAttribute("href", "/cabinets/c1/menu");
  expect(screen.getByRole("navigation", { name: "Gastansicht" })).toContainElement(back);
  expect(screen.getByText("Gastansicht")).toBeVisible();
});
