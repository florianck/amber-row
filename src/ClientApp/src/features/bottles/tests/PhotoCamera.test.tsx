import { screen, waitFor } from "@testing-library/react";
import { expect, test } from "vitest";
import { server } from "../../../testing/server";
import { bottleHandlers } from "../bottleHandlers";
import { storedNewBottlePhotos } from "../newBottlePhotos";
import { aBackCamera, offerCamera, renderCamera } from "./fakeCamera";
import { aPhoto, fakeBrowserPhotos } from "./fakePhotos";

function showFrame(video: HTMLElement, width: number, height: number) {
  Object.defineProperty(video, "videoWidth", { value: width });
  Object.defineProperty(video, "videoHeight", { value: height });
}

test("the camera opens the back camera and asks for the whole bottle with its label readable", async () => {
  const { getUserMedia, stream } = aBackCamera();
  renderCamera();

  const video = await screen.findByLabelText("Foto aufnehmen");
  await waitFor(() => {
    expect(video).toHaveProperty("srcObject", stream);
  });
  expect(getUserMedia).toHaveBeenCalledWith({
    audio: false,
    video: {
      facingMode: { ideal: "environment" },
      width: { ideal: 3840 },
      height: { ideal: 2160 },
    },
  });
  expect(screen.getByRole("heading", { level: 1, name: "Foto aufnehmen" })).toBeInTheDocument();
  expect(screen.getByText("Die ganze Flasche, Etikett lesbar")).toBeVisible();
  expect(screen.getByText("Eine Flasche pro Foto")).toBeVisible();
  expect(screen.getByRole("link", { name: "Abbrechen" })).toHaveAttribute("href", "/cabinets/c1");
  expect(screen.getByRole("button", { name: "Auslösen" })).toBeVisible();
  expect(screen.getByRole("button", { name: "Aus Fotos wählen" })).toBeVisible();
});

test("the shutter takes a photo and keeps the camera open for the back; Fertig opens the form with both", async () => {
  aBackCamera();
  const { encoded } = fakeBrowserPhotos({ width: 3840, height: 2160 });
  const received: File[] = [];
  server.use(bottleHandlers.storesPhoto("0123456789abcdef0123456789abcdef", received));
  const { person, router } = renderCamera();
  showFrame(await screen.findByLabelText("Foto aufnehmen"), 3840, 2160);
  expect(screen.queryByRole("button", { name: "Fertig" })).not.toBeInTheDocument();

  await person.click(screen.getByRole("button", { name: "Auslösen" }));
  expect(await screen.findByText("Foto 1 von 3 aufgenommen")).toBeVisible();
  await person.click(screen.getByRole("button", { name: "Auslösen" }));
  expect(await screen.findByText("Foto 2 von 3 aufgenommen")).toBeVisible();
  expect(router.state.location.pathname).toBe("/bottles/new/camera");
  expect(screen.queryByRole("button", { name: "Aus Fotos wählen" })).not.toBeInTheDocument();
  await person.click(screen.getByRole("button", { name: "Fertig" }));

  await waitFor(() => {
    expect(router.state.location.href).toBe("/bottles/new?cabinet=c1");
  });
  await waitFor(() => {
    expect(received).toHaveLength(2);
  });
  expect(storedNewBottlePhotos().photos).toHaveLength(2);
  expect(encoded).toContainEqual({
    width: 3840,
    height: 2160,
    quality: 0.92,
    type: "image/jpeg",
  });
  expect(encoded).toContainEqual({
    width: 2000,
    height: 1125,
    quality: 0.85,
    type: "image/jpeg",
  });
});

test("the third shot opens the form by itself", async () => {
  aBackCamera();
  fakeBrowserPhotos({ width: 3840, height: 2160 });
  const received: File[] = [];
  server.use(bottleHandlers.storesPhoto("0123456789abcdef0123456789abcdef", received));
  const { person, router } = renderCamera();
  showFrame(await screen.findByLabelText("Foto aufnehmen"), 3840, 2160);

  await person.click(screen.getByRole("button", { name: "Auslösen" }));
  await screen.findByText("Foto 1 von 3 aufgenommen");
  await person.click(screen.getByRole("button", { name: "Auslösen" }));
  await screen.findByText("Foto 2 von 3 aufgenommen");
  await person.click(screen.getByRole("button", { name: "Auslösen" }));

  await waitFor(() => {
    expect(router.state.location.href).toBe("/bottles/new?cabinet=c1");
  });
  await waitFor(() => {
    expect(received).toHaveLength(3);
  });
});

test("cancelling the camera leaves the shots behind", async () => {
  aBackCamera();
  fakeBrowserPhotos({ width: 3840, height: 2160 });
  const received: File[] = [];
  server.use(bottleHandlers.storesPhoto("0123456789abcdef0123456789abcdef", received));
  const { person, router } = renderCamera();
  showFrame(await screen.findByLabelText("Foto aufnehmen"), 3840, 2160);
  await person.click(screen.getByRole("button", { name: "Auslösen" }));
  await screen.findByText("Foto 1 von 3 aufgenommen");

  await person.click(screen.getByRole("link", { name: "Abbrechen" }));

  await waitFor(() => {
    expect(router.state.location.pathname).toBe("/cabinets/c1");
  });
  expect(received).toEqual([]);
  expect(storedNewBottlePhotos().photos).toEqual([]);
});

test("the shutter does nothing before the camera shows a picture", async () => {
  aBackCamera();
  const { encoded } = fakeBrowserPhotos();
  const { person, router } = renderCamera();
  await screen.findByLabelText("Foto aufnehmen");

  await person.click(screen.getByRole("button", { name: "Auslösen" }));

  expect(encoded).toEqual([]);
  expect(router.state.location.pathname).toBe("/bottles/new/camera");
});

test("opening the form with the shots starts the next visit with none", async () => {
  aBackCamera();
  fakeBrowserPhotos({ width: 3840, height: 2160 });
  server.use(bottleHandlers.storesPhoto("0123456789abcdef0123456789abcdef", []));
  const { person, router } = renderCamera();
  showFrame(await screen.findByLabelText("Foto aufnehmen"), 3840, 2160);
  await person.click(screen.getByRole("button", { name: "Auslösen" }));
  await screen.findByText("Foto 1 von 3 aufgenommen");

  await person.click(screen.getByRole("button", { name: "Fertig" }));

  await waitFor(() => {
    expect(router.state.location.href).toBe("/bottles/new?cabinet=c1");
  });
  expect(screen.queryByText(/aufgenommen/u)).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Fertig" })).not.toBeInTheDocument();
});

const cameraUnavailable =
  "Die Kamera ist nicht verfügbar. Erlaube den Zugriff auf die Kamera oder wähle ein Foto aus deinen Fotos.";

async function chooseFromTheLibraryInstead() {
  fakeBrowserPhotos();
  const received: File[] = [];
  server.use(bottleHandlers.storesPhoto("0123456789abcdef0123456789abcdef", received));
  const { person, router } = renderCamera();
  const message = await screen.findByText(cameraUnavailable);
  await person.upload(screen.getByLabelText("Aus Fotos wählen", { selector: "input" }), [
    aPhoto("front.jpg"),
    aPhoto("back.jpg"),
  ]);
  await waitFor(() => {
    expect(router.state.location.href).toBe("/bottles/new?cabinet=c1");
  });
  await waitFor(() => {
    expect(received).toHaveLength(2);
  });
  return message;
}

test("when the Owner refuses the camera the page says so and the photo library still works", async () => {
  offerCamera(() => Promise.reject(new DOMException("Permission denied", "NotAllowedError")));

  expect(await chooseFromTheLibraryInstead()).toBeVisible();
});

test("without a camera the page says so and the photo library still works", async () => {
  expect(await chooseFromTheLibraryInstead()).toBeVisible();
});
