import { screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { renderWithProviders } from "../../../testing/renderWithProviders";
import { BackToMenu } from "../BackToMenu";

test("a Guest goes back from a Bottle to the Menu", async () => {
  renderWithProviders(<BackToMenu cabinetId="c1" preview={false} />);

  expect(await screen.findByRole("link", { name: "Zurück zur Karte" })).toHaveAttribute("href", "/menu/c1");
});

test("an Owner previewing a Bottle goes back to the Menu still in the preview", async () => {
  renderWithProviders(<BackToMenu cabinetId="c1" preview />);

  expect(await screen.findByRole("link", { name: "Zurück zur Karte" })).toHaveAttribute(
    "href",
    "/menu/c1?preview=true",
  );
});
