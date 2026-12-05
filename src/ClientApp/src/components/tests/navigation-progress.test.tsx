import { screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { renderWithProviders } from "../../testing/renderWithProviders";
import { NavigationProgress } from "../navigation-progress";

test("while the next screen loads, a progress bar says so", async () => {
  renderWithProviders(<NavigationProgress pending />);

  expect(await screen.findByRole("progressbar", { name: "Wird geladen" })).toBeInTheDocument();
});

test("once the screen is there, the progress bar is gone", async () => {
  renderWithProviders(
    <>
      <NavigationProgress pending={false} />
      <p>Zuhause</p>
    </>,
  );

  await screen.findByText("Zuhause");
  expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();
});
