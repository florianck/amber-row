import { act, screen } from "@testing-library/react";
import { expect, onTestFinished, test, vi } from "vitest";
import { renderWithProviders } from "../../../testing/renderWithProviders";
import { NewVersionPrompt } from "../NewVersionPrompt";
import { type ServiceWorkerVersions, watchForNewVersion } from "../newVersion";

type VersionEvent = "waiting" | "controlling";

function aServiceWorker() {
  const listeners = new Map<VersionEvent, (() => void)[]>();
  const serviceWorker = {
    register: vi.fn<ServiceWorkerVersions["register"]>(() => Promise.resolve()),
    update: vi.fn<ServiceWorkerVersions["update"]>(() => Promise.resolve()),
    messageSkipWaiting: vi.fn<ServiceWorkerVersions["messageSkipWaiting"]>(),
    addEventListener: (type: VersionEvent, listener: () => void) => {
      listeners.set(type, [...(listeners.get(type) ?? []), listener]);
    },
  };
  const emit = (type: VersionEvent) => {
    act(() => {
      for (const listener of listeners.get(type) ?? []) {
        listener();
      }
    });
  };
  return { serviceWorker, emit };
}

function watch(serviceWorker: ServiceWorkerVersions) {
  const reloadPage = vi.fn<() => void>();
  onTestFinished(watchForNewVersion(serviceWorker, reloadPage));
  return reloadPage;
}

function returnToTheApp(visibilityState: DocumentVisibilityState) {
  vi.spyOn(document, "visibilityState", "get").mockReturnValue(visibilityState);
  document.dispatchEvent(new Event("visibilitychange"));
}

test("the service worker is registered and no prompt shows while this is the newest version", async () => {
  const { serviceWorker } = aServiceWorker();
  watch(serviceWorker);
  renderWithProviders(<NewVersionPrompt />);

  expect(await screen.findByRole("status")).toBeEmptyDOMElement();
  expect(serviceWorker.register).toHaveBeenCalledOnce();
});

test("a waiting new version asks to reload and reloads only after the Owner taps Neu laden", async () => {
  const { serviceWorker, emit } = aServiceWorker();
  const reloadPage = watch(serviceWorker);
  const { person } = renderWithProviders(<NewVersionPrompt />);

  emit("waiting");
  expect(await screen.findByRole("status")).toHaveTextContent("Neue Version verfügbar");
  emit("controlling");
  expect(reloadPage).not.toHaveBeenCalled();
  expect(serviceWorker.messageSkipWaiting).not.toHaveBeenCalled();

  await person.click(screen.getByRole("button", { name: "Neu laden" }));
  expect(serviceWorker.messageSkipWaiting).toHaveBeenCalledOnce();
  expect(reloadPage).not.toHaveBeenCalled();
  emit("controlling");
  expect(reloadPage).toHaveBeenCalledOnce();
});

test("returning to the app looks for a new version", () => {
  const { serviceWorker } = aServiceWorker();
  watch(serviceWorker);

  returnToTheApp("hidden");
  expect(serviceWorker.update).not.toHaveBeenCalled();
  returnToTheApp("visible");
  expect(serviceWorker.update).toHaveBeenCalledOnce();
});

test("after watching stops, returning to the app no longer looks for a new version", () => {
  const { serviceWorker } = aServiceWorker();
  const reloadPage = vi.fn<() => void>();
  const stop = watchForNewVersion(serviceWorker, reloadPage);

  stop();
  returnToTheApp("visible");
  expect(serviceWorker.update).not.toHaveBeenCalled();
});
