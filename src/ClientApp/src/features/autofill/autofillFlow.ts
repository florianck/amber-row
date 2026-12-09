import type { AutofillSuggestion, SuggestedFields } from "../../apiClient/generated/data-contracts";

export type AutofillFlow =
  | { status: "idle" }
  | { status: "uploading" }
  | { status: "reading"; photos: string[] }
  | { status: "suggested"; photos: string[]; fields: SuggestedFields }
  | { status: "notRecognised"; photos: string[] }
  | { status: "failed"; photos: string[] }
  | { status: "allowanceUsedUp"; photos: string[] }
  | { status: "budgetUsedUp"; photos: string[] };

export type AutofillAction =
  | { type: "photoUploading" }
  | { type: "photoGone" }
  | { type: "reading"; photos: string[] }
  | { type: "answered"; photos: string[]; suggestion: AutofillSuggestion }
  | { type: "failed"; photos: string[] }
  | { type: "allowanceUsedUp"; photos: string[] }
  | { type: "budgetUsedUp"; photos: string[] };

export const nothingToRead: AutofillFlow = { status: "idle" };

type Answer = Extract<AutofillAction, { type: "answered" | "failed" | "allowanceUsedUp" | "budgetUsedUp" }>;

function answerOf(photos: string[], action: Answer): AutofillFlow {
  switch (action.type) {
    case "answered": {
      return action.suggestion.recognised
        ? { status: "suggested", photos, fields: action.suggestion.fields }
        : { status: "notRecognised", photos };
    }
    case "failed": {
      return { status: "failed", photos };
    }
    case "allowanceUsedUp": {
      return { status: "allowanceUsedUp", photos };
    }
    case "budgetUsedUp": {
      return { status: "budgetUsedUp", photos };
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
      return { status: "reading", photos: action.photos };
    }
    case "answered":
    case "failed":
    case "allowanceUsedUp":
    case "budgetUsedUp": {
      return flow.status === "reading" && flow.photos === action.photos ? answerOf(action.photos, action) : flow;
    }
  }
}
