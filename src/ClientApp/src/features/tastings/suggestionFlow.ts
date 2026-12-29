import type { NewSuggestedTasting } from "../../apiClient/generated/data-contracts";
import type { tastingProblem } from "./tastingProblems";

export interface SuggestionRequest {
  cabinetId: string;
  wanted: NewSuggestedTasting;
}

type Problem = ReturnType<typeof tastingProblem>;

type Refused = "interrupted" | "allowanceUsedUp" | "budgetUsedUp";

export type SuggestionFlow =
  | { status: "idle" }
  | {
      status: "asking";
      request: SuggestionRequest;
      takingLonger: boolean;
      arrived: boolean;
    }
  | { status: "failed"; request: SuggestionRequest; problem: Problem }
  | { status: Refused; request: SuggestionRequest };

export type SuggestionAction =
  | { type: "asked"; request: SuggestionRequest }
  | { type: "takingLonger" }
  | { type: "arrived" }
  | { type: "failed"; problem: Problem }
  | { type: Refused };

export const noSuggestion: SuggestionFlow = { status: "idle" };

export function suggestionFlow(flow: SuggestionFlow, action: SuggestionAction): SuggestionFlow {
  if (action.type === "asked") {
    return {
      status: "asking",
      request: action.request,
      takingLonger: false,
      arrived: false,
    };
  }
  if (flow.status !== "asking") {
    return flow;
  }
  switch (action.type) {
    case "takingLonger": {
      return { ...flow, takingLonger: true };
    }
    case "arrived": {
      return { ...flow, arrived: true };
    }
    case "failed": {
      return {
        status: "failed",
        request: flow.request,
        problem: action.problem,
      };
    }
    case "interrupted":
    case "allowanceUsedUp":
    case "budgetUsedUp": {
      return { status: action.type, request: flow.request };
    }
  }
}
