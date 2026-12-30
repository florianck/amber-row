import { expect, test } from "vitest";
import { requestedDram, shownDram } from "../guideStep";

test.each([
  [undefined, 1],
  [0, 1],
  [-3, 1],
  ["x", 1],
  [2.5, 1],
  [1, 1],
  [2, 2],
  [9, 9],
])("the Dram asked for in the address %j is %i", (value, dram) => {
  expect(requestedDram(value)).toBe(dram);
});

test.each([
  [1, 1],
  [3, 3],
  [9, 3],
])("Dram %i of three shows Dram %i", (asked, shown) => {
  expect(shownDram(asked, 3)).toBe(shown);
});
