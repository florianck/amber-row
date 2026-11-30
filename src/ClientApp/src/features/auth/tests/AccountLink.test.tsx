import { screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { renderWithProviders } from "../../../testing/renderWithProviders";
import { AccountLink } from "../AccountLink";
import { anOwner } from "../authHandlers";

test("the avatar with the Owner's initial leads to the account", async () => {
  renderWithProviders(<AccountLink owner={anOwner({ username: "niko" })} />);

  const avatar = await screen.findByRole("link", { name: "Konto" });
  expect(avatar).toHaveAttribute("href", "/account");
  expect(avatar).toHaveTextContent("N");
});
