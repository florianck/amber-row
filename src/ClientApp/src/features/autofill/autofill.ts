import type { QueryClient } from "@tanstack/react-query";
import { autofillApi } from "../../apiClient/apiClient";
import { AppError, callApi } from "../../apiClient/appError";
import type { SuggestedFields } from "../../apiClient/generated/data-contracts";
import { createReducerStore } from "../../state/createReducerStore";
import { autofillFlow, nothingToRead } from "./autofillFlow";
import { autofillQueries } from "./autofillQueries";

export type WatchedPhoto = { status: "none" | "uploading" | "refused" } | { status: "stored"; key: string };

type Fill = (fields: SuggestedFields) => void;

interface Following {
  queryClient: QueryClient;
  stop: () => void;
}

const store = createReducerStore(autofillFlow, nothingToRead);

let following: Following | null = null;
let fill: Fill | null = null;

export const useAutofill = () => store.useSelector((flow) => flow);

export const useAutofillSuggestion = () =>
  store.useSelector((flow) => (flow.status === "suggested" ? flow.fields : null));

function fillWithTheSuggestion() {
  const flow = store.getState();
  if (flow.status === "suggested") {
    fill?.(flow.fields);
  }
}

async function readTheLabel(photo: string, queryClient: QueryClient): Promise<void> {
  store.dispatch({ type: "reading", photo });
  try {
    const suggestion = await callApi(autofillApi.autofillBottle({ photo }));
    await queryClient.cancelQueries({ queryKey: autofillQueries.allowance().queryKey });
    queryClient.setQueryData(autofillQueries.allowance().queryKey, suggestion.allowance);
    store.dispatch({ type: "answered", photo, suggestion });
    fillWithTheSuggestion();
  } catch (error) {
    if (error instanceof AppError && error.code === "autofill.allowance-used-up") {
      store.dispatch({ type: "allowanceUsedUp", photo });
      await queryClient.invalidateQueries({ queryKey: autofillQueries.allowance().queryKey });
    } else {
      store.dispatch({ type: "failed", photo });
    }
  }
}

function follow(photo: WatchedPhoto, queryClient: QueryClient) {
  if (photo.status === "uploading") {
    store.dispatch({ type: "photoUploading" });
  } else if (photo.status !== "stored") {
    store.dispatch({ type: "photoGone" });
  } else if (["idle", "uploading"].includes(store.getState().status)) {
    void readTheLabel(photo.key, queryClient);
  }
}

export const forgetAutofill = () => {
  following?.stop();
  following = null;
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
  following?.stop();
  store.reset();
  const stop = watch((photo) => {
    follow(photo, queryClient);
  });
  following = { queryClient, stop };
}

export function fillWithAutofill(filler: Fill): void {
  fill = filler;
  fillWithTheSuggestion();
}

export function retryAutofill(): void {
  const flow = store.getState();
  if (flow.status === "failed" && following !== null) {
    void readTheLabel(flow.photo, following.queryClient);
  }
}
