import { setImmediate } from "node:timers/promises";
import "@testing-library/jest-dom/vitest";
import "fake-indexeddb/auto";
import { onlineManager } from "@tanstack/react-query";
import { cleanup } from "@testing-library/react";
import { afterAll, afterEach, beforeAll, vi } from "vitest";
import { server } from "./server";

// Stores outlive a test. Reset through zustand: importing createReducerStore here would tie every test to it.
const storeResets = vi.hoisted(() => new Set<() => void>());

// Only createReducerStore calls zustand (ADR-0011), always in the curried form.
vi.mock("zustand", async (importOriginal) => {
  type Store = { getState: () => unknown; setState: (state: unknown, replace: true) => void };
  const zustand = await importOriginal<{ create: () => (creator: () => unknown) => Store }>();
  return {
    create: () => (creator: () => unknown) => {
      const useStore = zustand.create()(creator);
      const initial = useStore.getState();
      storeResets.add(() => {
        useStore.setState(initial, true);
      });
      return useStore;
    },
  };
});

// jsdom does no layout and has no scrollIntoView.
Element.prototype.scrollIntoView = function scrollIntoView() {};

beforeAll(() => {
  server.listen({ onUnhandledFrame: "error" });
});
afterEach(async () => {
  cleanup();
  // Requests the test left on their way reach its own handlers, not the next test's.
  await setImmediate();
  server.resetHandlers();
  for (const reset of storeResets) {
    reset();
  }
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  onlineManager.setOnline(true);
});
afterAll(() => {
  server.close();
});
