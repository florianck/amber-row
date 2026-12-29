import { cleanup, screen, waitFor } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { forgetBackCamera } from "../backCamera";
import { aBackCamera, offerCamera, renderCamera } from "./fakeCamera";
import { deferred } from "./fakePhotos";

const cameraUnavailable =
  "Die Kamera ist nicht verfügbar. Erlaube den Zugriff auf die Kamera oder wähle ein Foto aus deinen Fotos.";

test("leaving the camera turns it off", async () => {
  const { track, stream } = aBackCamera();
  renderCamera();
  const video = await screen.findByLabelText("Foto aufnehmen");
  await waitFor(() => {
    expect(video).toHaveProperty("srcObject", stream);
  });

  cleanup();

  await waitFor(() => {
    expect(track.stop).toHaveBeenCalledOnce();
  });
});

test("a camera that opens only after the Owner left is turned off at once", async () => {
  const track = { stop: vi.fn<() => void>() };
  const opening = deferred();
  offerCamera(async () => {
    await opening.promise;
    return { getTracks: () => [track] };
  });
  renderCamera();
  await screen.findByLabelText("Foto aufnehmen");
  cleanup();

  opening.resolve();

  await waitFor(() => {
    expect(track.stop).toHaveBeenCalledOnce();
  });
});

test("a camera that opens only after the Owner left is not shown on the page they left", async () => {
  const opening = deferred();
  const track = { stop: vi.fn<() => void>() };
  const stream = { getTracks: () => [track] };
  offerCamera(async () => {
    await opening.promise;
    return stream;
  });
  renderCamera();
  const video = await screen.findByLabelText("Foto aufnehmen");
  cleanup();

  opening.resolve();

  await waitFor(() => {
    expect(track.stop).toHaveBeenCalledOnce();
  });
  expect(video).not.toHaveProperty("srcObject", stream);
});

test("a camera refused only after the Owner left does not mark the camera unavailable for the next visit", async () => {
  const asking = deferred();
  offerCamera(async () => {
    await asking.promise;
    throw new DOMException("Permission denied", "NotAllowedError");
  });
  renderCamera();
  await screen.findByLabelText("Foto aufnehmen");
  cleanup();

  asking.resolve();
  await asking.promise;
  const { stream } = aBackCamera();
  renderCamera();

  const video = await screen.findByLabelText("Foto aufnehmen");
  await waitFor(() => {
    expect(video).toHaveProperty("srcObject", stream);
  });
  expect(screen.queryByText(cameraUnavailable)).not.toBeInTheDocument();
});

test("forgetting the back camera lets the next visit try the camera again", async () => {
  offerCamera(() => Promise.reject(new DOMException("Permission denied", "NotAllowedError")));
  renderCamera();
  await screen.findByText(cameraUnavailable);
  cleanup();
  const { stream } = aBackCamera();

  forgetBackCamera();
  renderCamera();

  const video = await screen.findByLabelText("Foto aufnehmen");
  await waitFor(() => {
    expect(video).toHaveProperty("srcObject", stream);
  });
});
