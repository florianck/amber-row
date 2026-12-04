import "@testing-library/jest-dom/vitest";
import "fake-indexeddb/auto";
import { onlineManager } from "@tanstack/react-query";
import { cleanup } from "@testing-library/react";
import { afterAll, afterEach, beforeAll, vi } from "vitest";
import { resetEveryReducerStore } from "../state/createReducerStore";
import { offlineCache } from "../state/offlineCache";
import { server } from "./server";

// jsdom does no layout and has no scrollIntoView.
Element.prototype.scrollIntoView = function scrollIntoView() {};

beforeAll(() => {
  server.listen({ onUnhandledFrame: "error" });
});
afterEach(async () => {
  cleanup();
  await offlineCache.forget();
  server.resetHandlers();
  resetEveryReducerStore();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  onlineManager.setOnline(true);
});
afterAll(() => {
  server.close();
});
