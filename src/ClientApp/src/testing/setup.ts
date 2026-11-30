import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterAll, afterEach, beforeAll, vi } from "vitest";
import { resetEveryReducerStore } from "../state/createReducerStore";
import { server } from "./server";

beforeAll(() => {
  server.listen({ onUnhandledFrame: "error" });
});
afterEach(() => {
  cleanup();
  server.resetHandlers();
  resetEveryReducerStore();
  vi.unstubAllGlobals();
});
afterAll(() => {
  server.close();
});
