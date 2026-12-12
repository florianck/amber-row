import { fireEvent, screen } from "@testing-library/react";
import { vi } from "vitest";

// jsdom lays nothing out and decodes no image, so the crop step sees the phone's screen and the photo's size only through these.
export function fakeCropLayout(photo: { width: number; height: number }) {
  vi.spyOn(HTMLImageElement.prototype, "naturalWidth", "get").mockReturnValue(photo.width);
  vi.spyOn(HTMLImageElement.prototype, "naturalHeight", "get").mockReturnValue(photo.height);
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue(DOMRect.fromRect({ width: 300, height: 400 }));
}

export async function photoLoaded(name: string) {
  fireEvent.load(await screen.findByRole("img", { name }));
}
