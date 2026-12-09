import { fireEvent, screen, waitFor } from "@testing-library/react";
import axe from "axe-core";
import { expect, test, vi } from "vitest";
import { renderWithProviders } from "../../../testing/renderWithProviders";
import { CropStep } from "../CropStep";
import type { PhotoCrop } from "../cropGeometry";
import { fakeCropLayout, photoLoaded } from "./fakeCropLayout";

const source = "http://localhost:9000/photos/0123456789abcdef0123456789abcdef";
const alt = "Foto 1 von Metaxa 12 Stars";

function renderCropStep() {
  fakeCropLayout({ width: 2000, height: 1500 });
  const onApply = vi.fn<(crop: PhotoCrop) => void>();
  const onCancel = vi.fn<() => void>();
  const rendered = renderWithProviders(<CropStep source={source} alt={alt} onApply={onApply} onCancel={onCancel} />);
  return { onApply, onCancel, ...rendered };
}

const blockingImpacts = new Set(["serious", "critical"]);

async function blockingViolations() {
  const { violations } = await axe.run(document.body);
  return violations.filter((violation) => blockingImpacts.has(String(violation.impact)));
}

const apply = () => screen.getByRole("button", { name: "Übernehmen" });

test("the crop step names every control, says the original is not kept and passes axe", async () => {
  renderCropStep();
  await photoLoaded(alt);

  expect(screen.getByRole("img", { name: alt })).toHaveAttribute("src", source);
  expect(screen.getByRole("img", { name: alt })).toHaveAttribute("crossorigin", "anonymous");
  expect(screen.getByRole("group", { name: "Ausschnitt" })).toHaveAccessibleDescription(
    "Die Pfeiltasten verschieben das Foto.",
  );
  expect(screen.getByRole("slider", { name: "Zoom" })).toBeVisible();
  expect(screen.getByRole("slider", { name: "Gerade richten" })).toHaveAttribute("min", "-45");
  expect(screen.getByRole("slider", { name: "Gerade richten" })).toHaveAttribute("max", "45");
  expect(screen.getByRole("button", { name: "Um 90° drehen" })).toBeVisible();
  expect(screen.getByRole("button", { name: "Abbrechen" })).toBeVisible();
  expect(screen.getByText("Der Zuschnitt ersetzt das Foto, das Original wird nicht aufbewahrt.")).toBeVisible();
  expect(await blockingViolations()).toEqual([]);
});

test("Übernehmen reports the 3:4 area in photo pixels that the frame shows", async () => {
  const { onApply, person } = renderCropStep();
  await photoLoaded(alt);

  await person.click(apply());

  expect(onApply).toHaveBeenCalledWith({ area: { x: 438, y: 0, width: 1125, height: 1500 }, rotation: 0 });
});

test("a 90° turn stands the photo on its side and the frame then spans its whole width", async () => {
  const { onApply, person } = renderCropStep();
  await photoLoaded(alt);

  await person.click(screen.getByRole("button", { name: "Um 90° drehen" }));
  await person.click(apply());

  expect(onApply).toHaveBeenLastCalledWith({ area: { x: 0, y: 0, width: 1500, height: 2000 }, rotation: 90 });
});

test("Gerade richten adds its angle to the turns", async () => {
  const { onApply, person } = renderCropStep();
  await photoLoaded(alt);

  await person.click(screen.getByRole("button", { name: "Um 90° drehen" }));
  fireEvent.change(screen.getByRole("slider", { name: "Gerade richten" }), { target: { value: "-7" } });
  await person.click(apply());

  expect(screen.getByRole("slider", { name: "Gerade richten" })).toHaveAttribute("aria-valuetext", "-7°");
  expect(onApply).toHaveBeenLastCalledWith(expect.objectContaining({ rotation: 83 }));
});

test("four 90° turns bring the photo back upright", async () => {
  const { onApply, person } = renderCropStep();
  await photoLoaded(alt);

  for (const _ of [1, 2, 3, 4]) {
    await person.click(screen.getByRole("button", { name: "Um 90° drehen" }));
  }
  await person.click(apply());

  expect(onApply).toHaveBeenLastCalledWith(expect.objectContaining({ rotation: 0 }));
});

test("the arrow keys move the photo under the frame", async () => {
  const { onApply, person } = renderCropStep();
  await photoLoaded(alt);

  screen.getByRole("group", { name: "Ausschnitt" }).focus();
  await person.keyboard("{ArrowLeft}");
  await person.click(apply());

  expect(onApply).toHaveBeenLastCalledWith({ area: { x: 504, y: 0, width: 1125, height: 1500 }, rotation: 0 });
});

test("zooming in until the crop is under 900 px tall warns about print quality but still applies", async () => {
  const { onApply, person } = renderCropStep();
  await photoLoaded(alt);
  expect(screen.queryByText("Ausschnitt zu klein für den Druck")).not.toBeInTheDocument();

  fireEvent.change(screen.getByRole("slider", { name: "Zoom" }), { target: { value: "2" } });

  expect(await screen.findByText("Ausschnitt zu klein für den Druck")).toBeVisible();
  await person.click(apply());
  expect(onApply).toHaveBeenLastCalledWith({ area: { x: 719, y: 375, width: 563, height: 750 }, rotation: 0 });
});

test("Übernehmen waits until the photo has loaded", async () => {
  const { onApply, person } = renderCropStep();

  await person.click(await screen.findByRole("button", { name: "Übernehmen" }));

  expect(onApply).not.toHaveBeenCalled();
  await photoLoaded(alt);
  await waitFor(() => {
    expect(apply()).not.toHaveAttribute("aria-disabled", "true");
  });
});

test("Abbrechen reports only the cancel", async () => {
  const { onApply, onCancel, person } = renderCropStep();
  await photoLoaded(alt);

  await person.click(screen.getByRole("button", { name: "Abbrechen" }));

  expect(onCancel).toHaveBeenCalledOnce();
  expect(onApply).not.toHaveBeenCalled();
});
