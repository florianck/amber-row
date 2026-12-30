import { onTestFinished, vi } from "vitest";

export function offerWakeLock(request: (type: string) => Promise<unknown>) {
  Object.defineProperty(navigator, "wakeLock", { value: { request }, configurable: true });
  onTestFinished(() => {
    Reflect.deleteProperty(navigator, "wakeLock");
  });
}

export function aSentinel() {
  return { release: vi.fn<() => Promise<void>>(() => Promise.resolve()) };
}

export function aWakeLock() {
  const sentinels: ReturnType<typeof aSentinel>[] = [];
  const request = vi.fn<(type: string) => Promise<unknown>>(() => {
    const sentinel = aSentinel();
    sentinels.push(sentinel);
    return Promise.resolve(sentinel);
  });
  offerWakeLock(request);
  return { request, sentinels };
}

export function turnScreen(visibility: DocumentVisibilityState) {
  const spy = vi.spyOn(document, "visibilityState", "get").mockReturnValue(visibility);
  onTestFinished(() => {
    spy.mockRestore();
  });
  document.dispatchEvent(new Event("visibilitychange"));
}
