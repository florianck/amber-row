import { type ProblemMessageOf, problemMessageFrom } from "../../apiClient/appError";

const problemMessages = {
  "tastings.allowance-used-up": "errors.allowanceUsedUp",
  "tastings.already-completed": "errors.alreadyCompleted",
  "tastings.bottle-count-out-of-range": "errors.bottleCount",
  "tastings.bottle-not-suitable": "errors.bottleNotSuitable",
  "tastings.bottle-repeated": "errors.bottleRepeated",
  "tastings.budget-used-up": "errors.budgetUsedUp",
  "tastings.dram-gone": "errors.dramGone",
  "tastings.favourite-unknown": "errors.favouriteUnknown",
  "tastings.line-up-entry-invalid": "errors.lineUpEntryInvalid",
  "tastings.not-found": "errors.notFound",
  "tastings.suggestion-failed": "errors.suggestionFailed",
  "tastings.tasters-out-of-range": "errors.tasters",
  "tastings.title-invalid": "byHand.titleInvalid",
  "tastings.too-few-bottles": "errors.tooFewBottles",
  "tastings.wish-too-long": "errors.wishTooLong",
} as const;

export function tastingProblem(error: unknown): ProblemMessageOf<typeof problemMessages> {
  return problemMessageFrom(problemMessages, error);
}
