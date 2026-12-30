import { setImmediate } from "node:timers/promises";
import "@testing-library/jest-dom/vitest";
import "fake-indexeddb/auto";
import { onlineManager } from "@tanstack/react-query";
import { cleanup } from "@testing-library/react";
import { afterAll, afterEach, beforeAll, vi } from "vitest";
import { resetEveryReducerStore } from "../state/createReducerStore";
import { server } from "./server";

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
  resetEveryReducerStore();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  onlineManager.setOnline(true);
});
afterAll(() => {
  server.close();
});
