import { expect, test, vi } from "vitest";
import { keepScreenAwake } from "../wakeLock";
import { aSentinel, aWakeLock, offerWakeLock, turnScreen } from "./fakeWakeLock";

function mountGuide() {
  const release = keepScreenAwake(document.createElement("div"));
  return () => {
    release?.();
  };
}

test("the screen is kept awake while the guide is there", async () => {
  const { request, sentinels } = aWakeLock();

  const leave = mountGuide();

  expect(request).toHaveBeenCalledExactlyOnceWith("screen");
  await vi.waitFor(() => {
    expect(sentinels).toHaveLength(1);
  });
  expect(sentinels[0]?.release).not.toHaveBeenCalled();
  leave();
  expect(sentinels[0]?.release).toHaveBeenCalledOnce();
});

test("returning to the app asks again", async () => {
  const { request, sentinels } = aWakeLock();
  const leave = mountGuide();
  await Promise.resolve();

  turnScreen("hidden");
  expect(request).toHaveBeenCalledOnce();
  turnScreen("visible");

  await vi.waitFor(() => {
    expect(sentinels[0]?.release).toHaveBeenCalledOnce();
  });
  expect(request).toHaveBeenCalledTimes(2);
  leave();
  expect(sentinels[1]?.release).toHaveBeenCalledOnce();
});

test("a guide opened in a hidden page waits until it is visible", () => {
  const { request } = aWakeLock();
  turnScreen("hidden");

  const leave = mountGuide();

  expect(request).not.toHaveBeenCalled();
  turnScreen("visible");
  expect(request).toHaveBeenCalledOnce();
  leave();
});

test("after leaving, returning to the app asks for nothing", () => {
  const { request } = aWakeLock();
  const leave = mountGuide();

  leave();
  turnScreen("visible");

  expect(request).toHaveBeenCalledOnce();
});

test("a lock granted after leaving is released at once", async () => {
  const sentinel = aSentinel();
  let grant: ((lock: unknown) => void) | undefined;
  const granted = new Promise((resolve) => {
    grant = resolve;
  });
  offerWakeLock(() => granted);
  const leave = mountGuide();

  leave();
  grant?.(sentinel);

  await vi.waitFor(() => {
    expect(sentinel.release).toHaveBeenCalledOnce();
  });
});

test("a refused lock and a failing release stay silent", async () => {
  const unhandled = vi.fn<() => void>();
  process.on("unhandledRejection", unhandled);
  const request = vi.fn<() => Promise<unknown>>();
  request.mockRejectedValueOnce(new DOMException("battery saver", "NotAllowedError"));
  request.mockResolvedValue({ release: () => Promise.reject(new Error("gone")) });
  offerWakeLock(request);

  const leave = mountGuide();
  await Promise.resolve();
  turnScreen("visible");
  await Promise.resolve();
  leave();
  await new Promise((resolve) => {
    setTimeout(resolve, 10);
  });
  process.off("unhandledRejection", unhandled);

  expect(request).toHaveBeenCalledTimes(2);
  expect(unhandled).not.toHaveBeenCalled();
});

test("a browser without wake lock is left alone", () => {
  expect("wakeLock" in navigator).toBe(false);

  expect(keepScreenAwake(document.createElement("div"))).toBeUndefined();
});
