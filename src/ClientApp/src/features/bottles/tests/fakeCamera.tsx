import { onTestFinished, vi } from "vitest";
import { renderWithProviders } from "../../../testing/renderWithProviders";
import { PhotoCamera } from "../PhotoCamera";

export function offerCamera(getUserMedia: () => Promise<unknown>) {
  Object.defineProperty(navigator, "mediaDevices", {
    value: { getUserMedia },
    configurable: true,
  });
  onTestFinished(() => {
    Reflect.deleteProperty(navigator, "mediaDevices");
  });
}

export function aBackCamera() {
  const track = { stop: vi.fn<() => void>() };
  const stream = { getTracks: () => [track] };
  const getUserMedia = vi.fn<() => Promise<typeof stream>>(() => Promise.resolve(stream));
  offerCamera(getUserMedia);
  return { track, stream, getUserMedia };
}

export function renderCamera() {
  return renderWithProviders(<PhotoCamera cabinetId="c1" />, {
    path: "/bottles/new/camera?cabinet=c1",
  });
}
