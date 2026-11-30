import { screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { renderWithProviders } from "../../../testing/renderWithProviders";
import { MenuComingSoon } from "../ComingSoon";

test("the Menu says it is coming", async () => {
  renderWithProviders(<MenuComingSoon />);

  expect(await screen.findByRole("heading", { name: "Die Karte" })).toBeVisible();
  expect(
    screen.getByText(
      "Hier zeigst du deinen Gästen bald die Karte dieses Barschranks, als QR-Code, Link oder gedruckt.",
    ),
  ).toBeVisible();
});
