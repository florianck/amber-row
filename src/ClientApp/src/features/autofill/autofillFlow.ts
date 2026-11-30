import type { AutofillSuggestion, SuggestedFields } from "../../apiClient/generated/data-contracts";

export type AutofillFlow =
  | { status: "idle" }
  | { status: "uploading" }
  | { status: "reading"; photo: string }
  | { status: "suggested"; photo: string; fields: SuggestedFields }
  | { status: "notRecognised"; photo: string }
  | { status: "failed"; photo: string }
  | { status: "allowanceUsedUp"; photo: string }
  | { status: "budgetUsedUp"; photo: string };

export type AutofillAction =
  | { type: "photoUploading" }
  | { type: "photoGone" }
  | { type: "reading"; photo: string }
  | { type: "answered"; photo: string; suggestion: AutofillSuggestion }
  | { type: "failed"; photo: string }
  | { type: "allowanceUsedUp"; photo: string }
  | { type: "budgetUsedUp"; photo: string };

export const nothingToRead: AutofillFlow = { status: "idle" };

type Answer = Extract<AutofillAction, { type: "answered" | "failed" | "allowanceUsedUp" | "budgetUsedUp" }>;

function answerOf(photo: string, action: Answer): AutofillFlow {
  switch (action.type) {
    case "answered": {
      return action.suggestion.recognised
        ? { status: "suggested", photo, fields: action.suggestion.fields }
        : { status: "notRecognised", photo };
    }
    case "failed": {
      return { status: "failed", photo };
    }
    case "allowanceUsedUp": {
      return { status: "allowanceUsedUp", photo };
    }
    case "budgetUsedUp": {
      return { status: "budgetUsedUp", photo };
    }
  }
}

export function autofillFlow(flow: AutofillFlow, action: AutofillAction): AutofillFlow {
  switch (action.type) {
    case "photoUploading": {
      return { status: "uploading" };
    }
    case "photoGone": {
      return nothingToRead;
    }
    case "reading": {
      return { status: "reading", photo: action.photo };
    }
    case "answered":
    case "failed":
    case "allowanceUsedUp":
    case "budgetUsedUp": {
      return flow.status === "reading" && flow.photo === action.photo ? answerOf(action.photo, action) : flow;
    }
  }
}
