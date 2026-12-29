import { describe, expect, test } from "vitest";
import { type SuggestionAction, type SuggestionFlow, noSuggestion, suggestionFlow } from "../suggestionFlow";

const request = { cabinetId: "c1", wanted: { bottleCount: 3, tasters: 4 } };
const other = { cabinetId: "c2", wanted: { bottleCount: 2, tasters: 2 } };
const asking: SuggestionFlow = {
  status: "asking",
  request,
  takingLonger: false,
  arrived: false,
};

const settled: SuggestionFlow[] = [
  noSuggestion,
  { status: "failed", request, problem: "errors.suggestionFailed" },
  { status: "interrupted", request },
  { status: "allowanceUsedUp", request },
  { status: "budgetUsedUp", request },
];

const outcomes: [SuggestionAction, SuggestionFlow][] = [
  [{ type: "takingLonger" }, { status: "asking", request, takingLonger: true, arrived: false }],
  [{ type: "arrived" }, { status: "asking", request, takingLonger: false, arrived: true }],
  [
    { type: "failed", problem: "errors.tooFewBottles" },
    { status: "failed", request, problem: "errors.tooFewBottles" },
  ],
  [{ type: "interrupted" }, { status: "interrupted", request }],
  [{ type: "allowanceUsedUp" }, { status: "allowanceUsedUp", request }],
  [{ type: "budgetUsedUp" }, { status: "budgetUsedUp", request }],
];

describe("suggestionFlow", () => {
  test.each([asking, ...settled])("asking starts over from $status", (flow) => {
    expect(suggestionFlow(flow, { type: "asked", request: other })).toEqual({
      status: "asking",
      request: other,
      takingLonger: false,
      arrived: false,
    });
  });

  test.each(outcomes)("while asking, %j is taken", (action, expected) => {
    expect(suggestionFlow(asking, action)).toEqual(expected);
  });

  test.each(settled.flatMap((flow) => outcomes.map(([action]) => [flow, action] as const)))(
    "%j ignores %j",
    (flow, action) => {
      expect(suggestionFlow(flow, action)).toBe(flow);
    },
  );
});
