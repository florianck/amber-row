import { expect, test } from "vitest";
import { AppError } from "../../../apiClient/appError";
import texts from "../tastings.de.json";
import { tastingProblem } from "../tastingProblems";

test.each([
  ["tastings.allowance-used-up", "errors.allowanceUsedUp"],
  ["tastings.already-completed", "errors.alreadyCompleted"],
  ["tastings.bottle-count-out-of-range", "errors.bottleCount"],
  ["tastings.bottle-not-suitable", "errors.bottleNotSuitable"],
  ["tastings.bottle-repeated", "errors.bottleRepeated"],
  ["tastings.budget-used-up", "errors.budgetUsedUp"],
  ["tastings.dram-gone", "errors.dramGone"],
  ["tastings.favourite-unknown", "errors.favouriteUnknown"],
  ["tastings.line-up-entry-invalid", "errors.lineUpEntryInvalid"],
  ["tastings.not-found", "errors.notFound"],
  ["tastings.suggestion-failed", "errors.suggestionFailed"],
  ["tastings.tasters-out-of-range", "errors.tasters"],
  ["tastings.title-invalid", "byHand.titleInvalid"],
  ["tastings.too-few-bottles", "errors.tooFewBottles"],
  ["tastings.wish-too-long", "errors.wishTooLong"],
] as const)("%s has a German text", (code, key) => {
  expect(tastingProblem(new AppError(400, code))).toBe(key);
  const [group, name] = key.split(".");
  expect(texts).toHaveProperty([String(group), String(name)], expect.stringMatching(/\S/u));
});

test("an unknown failure says that it did not work", () => {
  expect(tastingProblem(new TypeError("offline"))).toBe("errors.unexpected");
});
