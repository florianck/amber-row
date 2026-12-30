import { readFileSync } from "node:fs";
import { expect, test } from "vitest";

// Stryker runs every test that reaches a changed module, one after another. What the setup loads, every test reaches.
test("the setup of every test reaches no mutated module but the reducer stores it resets", () => {
  const setup = readFileSync("src/testing/setup.ts", "utf8");

  const mutated = [...setup.matchAll(/from "\.\.\/(?<module>(?:features|state)\/[^"]+)"/gu)].map(
    (match) => match.groups?.["module"],
  );

  expect(mutated).toEqual(["state/createReducerStore"]);
});
