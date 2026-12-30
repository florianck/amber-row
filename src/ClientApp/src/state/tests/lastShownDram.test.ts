import { afterEach, expect, onTestFinished, test, vi } from "vitest";
import { forgetShownDram, lastShownDram, rememberShownDram } from "../lastShownDram";

afterEach(() => {
  localStorage.clear();
});

test("the Dram shown last is remembered for its Tasting", () => {
  rememberShownDram("t1", 2);
  rememberShownDram("t1", 3);

  expect(lastShownDram("t1")).toBe(3);
});

test("a Tasting never guided on this device has no Dram to resume", () => {
  expect(lastShownDram("t1")).toBeUndefined();
});

test("starting another Tasting replaces the one remembered", () => {
  rememberShownDram("t1", 2);

  rememberShownDram("t2", 1);

  expect(lastShownDram("t2")).toBe(1);
  expect(lastShownDram("t1")).toBeUndefined();
});

test.each([
  ["its own Tasting", "t1"],
  ["any Tasting", undefined],
])("forgetting %s drops the step", (_, tasting) => {
  rememberShownDram("t1", 2);

  forgetShownDram(tasting);

  expect(lastShownDram("t1")).toBeUndefined();
});

test("forgetting another Tasting keeps the step", () => {
  rememberShownDram("t1", 2);

  forgetShownDram("t2");

  expect(lastShownDram("t1")).toBe(2);
});

test.each(["not json", "null", "3", '{"tasting":"t1"}', '{"tasting":"t1","dram":"2"}'])(
  "a stored value %s is no step",
  (stored) => {
    rememberShownDram("t1", 2);
    const [key = ""] = Object.keys(localStorage);
    localStorage.setItem(key, stored);

    expect(lastShownDram("t1")).toBeUndefined();
    expect(() => {
      forgetShownDram("t1");
    }).not.toThrow();
  },
);

test.each(["getItem", "setItem", "removeItem"] as const)("storage refusing %s breaks nothing", (method) => {
  rememberShownDram("t1", 2);
  const refused = vi.spyOn(Storage.prototype, method).mockImplementation(() => {
    throw new DOMException("denied", "SecurityError");
  });
  onTestFinished(() => {
    refused.mockRestore();
  });

  expect(() => {
    rememberShownDram("t1", 3);
    lastShownDram("t1");
    forgetShownDram("t1");
    forgetShownDram();
  }).not.toThrow();
});
