import { fireEvent, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { renderWithProviders } from "../../testing/renderWithProviders";
import { Photo } from "../photo";

test("a photo still on its way is not shown half-loaded", async () => {
  renderWithProviders(<Photo src="https://photos.example/metaxa.jpg" alt="Foto von Metaxa" />);

  expect(await screen.findByRole("img", { name: "Foto von Metaxa" })).not.toHaveAttribute("data-loaded");
});

test("a photo that arrived is shown", async () => {
  renderWithProviders(<Photo src="https://photos.example/metaxa.jpg" alt="Foto von Metaxa" />);
  const photo = await screen.findByRole("img", { name: "Foto von Metaxa" });

  fireEvent.load(photo);

  expect(photo).toHaveAttribute("data-loaded");
});

test("a Bottle photo is loaded for the offline cache, so its real answer can be kept", async () => {
  renderWithProviders(<Photo src="https://photos.example/metaxa.jpg" alt="Foto von Metaxa" className="size-full" />);

  const photo = await screen.findByRole("img", { name: "Foto von Metaxa" });
  expect(photo).toHaveAttribute("crossorigin", "anonymous");
  expect(photo).toHaveClass("size-full");
});
