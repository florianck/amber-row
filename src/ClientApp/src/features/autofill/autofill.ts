import type { QueryClient } from "@tanstack/react-query";
import { autofillApi } from "../../apiClient/apiClient";
import { AppError, callApi } from "../../apiClient/appError";
import type { SuggestedFields } from "../../apiClient/generated/data-contracts";
import { createReducerStore } from "../../state/createReducerStore";
import { type AutofillFlow, autofillFlow, nothingToRead } from "./autofillFlow";
import { autofillQueries } from "./autofillQueries";

export type WatchedPhoto = { status: "none" | "uploading" | "refused" } | { status: "stored"; key: string };

type Fill = (fields: SuggestedFields) => void;

const store = createReducerStore(autofillFlow, nothingToRead);

let stopFollowing: (() => void) | null = null;
let client: QueryClient | null = null;
let fill: Fill | null = null;

export const useAutofill = () => store.useSelector((flow) => flow);

export const isReading = (flow: AutofillFlow) => flow.status === "uploading" || flow.status === "reading";

export const useAutofillReading = () => store.useSelector(isReading);

export const useAutofillSuggestion = () =>
  store.useSelector((flow) => (flow.status === "suggested" ? flow.fields : null));

function fillWithTheSuggestion() {
  const flow = store.getState();
  if (flow.status === "suggested") {
    fill?.(flow.fields);
  }
}

const refusals = new Map<string | undefined, "allowanceUsedUp" | "budgetUsedUp">([
  ["autofill.allowance-used-up", "allowanceUsedUp"],
  ["autofill.budget-used-up", "budgetUsedUp"],
]);

const refusalOf = (error: unknown) => (error instanceof AppError ? refusals.get(error.code) : undefined) ?? "failed";

async function readTheLabel(photos: string[], queryClient: QueryClient): Promise<void> {
  client = queryClient;
  store.dispatch({ type: "reading", photos });
  try {
    const suggestion = await callApi(autofillApi.autofillBottle({ photos }));
    await queryClient.cancelQueries({ queryKey: autofillQueries.allowance().queryKey });
    queryClient.setQueryData(autofillQueries.allowance().queryKey, suggestion.allowance);
    store.dispatch({ type: "answered", photos, suggestion });
    fillWithTheSuggestion();
  } catch (error) {
    store.dispatch({ type: refusalOf(error), photos });
    await queryClient.invalidateQueries({ queryKey: autofillQueries.allowance().queryKey });
  }
}

function follow(photo: WatchedPhoto, queryClient: QueryClient) {
  if (photo.status === "uploading") {
    store.dispatch({ type: "photoUploading" });
  } else if (photo.status !== "stored") {
    store.dispatch({ type: "photoGone" });
  } else if (["idle", "uploading"].includes(store.getState().status)) {
    void readTheLabel([photo.key], queryClient);
  }
}

export const forgetAutofill = () => {
  stopFollowing?.();
  stopFollowing = null;
  client = null;
  fill = null;
  store.reset();
};

export function followNewBottlePhoto({
  watch,
  queryClient,
}: {
  watch: (listener: (photo: WatchedPhoto) => void) => () => void;
  queryClient: QueryClient;
}): void {
  stopFollowing?.();
  store.reset();
  stopFollowing = watch((photo) => {
    follow(photo, queryClient);
  });
}

export function readStoredPhotos(photos: string[], queryClient: QueryClient): void {
  if (store.getState().status !== "reading") {
    void readTheLabel(photos, queryClient);
  }
}

export function fillWithAutofill(filler: Fill): void {
  fill = filler;
  fillWithTheSuggestion();
}

export function retryAutofill(): void {
  const flow = store.getState();
  if (flow.status === "failed" && client !== null) {
    void readTheLabel(flow.photos, client);
  }
}
