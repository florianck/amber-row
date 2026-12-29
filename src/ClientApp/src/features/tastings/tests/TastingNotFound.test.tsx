import { screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { buttonVariants } from "../../../components/button";
import { renderWithProviders } from "../../../testing/renderWithProviders";
import { TastingNotFound } from "../TastingNotFound";

test("a Tasting that does not exist says so and leads home", async () => {
  renderWithProviders(<TastingNotFound />);

  expect(await screen.findByRole("heading", { level: 1, name: "Dieses Tasting gibt es nicht" })).toBeVisible();
  expect(screen.getByText("Vielleicht wurde es gelöscht, oder der Link ist unvollständig.")).toBeVisible();
  expect(screen.getByRole("link", { name: "Zur Startseite" })).toHaveAttribute("href", "/");
});

test("the way home is a button across the whole width", async () => {
  renderWithProviders(<TastingNotFound />);

  const home = await screen.findByRole("link", { name: "Zur Startseite" });
  expect(home).toHaveClass(...buttonVariants({ variant: "ghost" }).split(" "), "w-full");
});
