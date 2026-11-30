import { screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { renderWithProviders } from "../../../testing/renderWithProviders";
import { AddBottleComingSoon, MenuComingSoon } from "../ComingSoon";

test("the Menu says it is coming", async () => {
  renderWithProviders(<MenuComingSoon />);

  expect(await screen.findByRole("heading", { name: "Die Karte" })).toBeVisible();
  expect(
    screen.getByText(
      "Hier zeigst du deinen Gästen bald die Karte dieses Barschranks, als QR-Code, Link oder gedruckt.",
    ),
  ).toBeVisible();
});

test("adding a Bottle says it is coming and leads back to the Cabinet", async () => {
  renderWithProviders(<AddBottleComingSoon />);

  expect(await screen.findByRole("heading", { level: 1, name: "Flasche hinzufügen" })).toBeVisible();
  expect(screen.getByText("Bald legst du hier Flaschen an, mit Foto oder von Hand.")).toBeVisible();
  expect(screen.getByRole("link", { name: "Zurück zum Barschrank" })).toHaveAttribute("href", "/");
});
