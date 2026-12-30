import { type QueryClient, mutationOptions } from "@tanstack/react-query";
import { tastingsApi } from "../../apiClient/apiClient";
import { AppError, callApi } from "../../apiClient/appError";
import type { NewLineUpEntry, NewTasting, Tasting } from "../../apiClient/generated/data-contracts";
import { answered, outdated } from "../../state/changes";
import { forgetShownDram } from "../../state/lastShownDram";
import { bottleQueries } from "../bottles/bottleQueries";
import type { SuggestionRequest } from "./suggestionFlow";
import { tastingQueries } from "./tastingQueries";

interface TastingByHand {
  cabinetId: string;
  tasting: NewTasting;
}

interface ChangedLineUp {
  tastingId: string;
  drams: NewLineUpEntry[];
}

interface Completion {
  tastingId: string;
  favouriteDramId: string | null;
}

interface TastingToDelete {
  tastingId: string;
  cabinetId: string;
}

function outdateList(queryClient: QueryClient, cabinetId: string) {
  return outdated(queryClient, {
    queryKey: tastingQueries.list(cabinetId).queryKey,
  });
}

function outdateDetail(queryClient: QueryClient, tastingId: string) {
  return outdated(queryClient, {
    queryKey: tastingQueries.detail(tastingId).queryKey,
  });
}

async function cacheTasting(queryClient: QueryClient, changed: Tasting) {
  await answered(queryClient, tastingQueries.detail(changed.id).queryKey, changed);
  await outdateList(queryClient, changed.cabinetId);
}

export const tastingMutations = {
  suggest: (queryClient: QueryClient) =>
    mutationOptions({
      mutationKey: [...tastingQueries.all, "suggest"],
      mutationFn: ({ cabinetId, wanted }: SuggestionRequest) => callApi(tastingsApi.suggestTasting(cabinetId, wanted)),
      onSuccess: (suggested) => cacheTasting(queryClient, suggested),
      // The server may have saved the Tasting although its answer never arrived.
      onSettled: async (_suggested, error, { cabinetId }) => {
        await Promise.all([
          error === null ? null : outdateList(queryClient, cabinetId),
          error instanceof AppError && error.code === "tastings.too-few-bottles"
            ? outdated(queryClient, {
                queryKey: bottleQueries.list(cabinetId).queryKey,
              })
            : null,
          outdated(queryClient, {
            queryKey: tastingQueries.allowance().queryKey,
          }),
        ]);
      },
    }),
  lineUp: (queryClient: QueryClient) =>
    mutationOptions({
      mutationFn: ({ cabinetId, tasting }: TastingByHand) => callApi(tastingsApi.lineUpTasting(cabinetId, tasting)),
      onSuccess: (linedUp) => cacheTasting(queryClient, linedUp),
      onError: (_error, { cabinetId }) =>
        outdated(queryClient, {
          queryKey: bottleQueries.list(cabinetId).queryKey,
        }),
    }),
  setLineUp: (queryClient: QueryClient) =>
    mutationOptions({
      mutationKey: [...tastingQueries.all, "set-line-up"],
      mutationFn: ({ tastingId, drams }: ChangedLineUp) => callApi(tastingsApi.setTastingLineUp(tastingId, { drams })),
      onSuccess: (changed) => cacheTasting(queryClient, changed),
      onError: (_error, { tastingId }) =>
        Promise.all([
          outdateDetail(queryClient, tastingId),
          outdated(queryClient, { queryKey: bottleQueries.lists() }),
        ]),
    }),
  complete: (queryClient: QueryClient) =>
    mutationOptions({
      mutationKey: [...tastingQueries.all, "complete"],
      mutationFn: ({ tastingId, favouriteDramId }: Completion) =>
        callApi(tastingsApi.completeTasting(tastingId, { favouriteDramId })),
      onSuccess: async (completed) => {
        forgetShownDram(completed.id);
        await cacheTasting(queryClient, completed);
      },
      onError: (_error, { tastingId }) => outdateDetail(queryClient, tastingId),
    }),
  delete: (queryClient: QueryClient) =>
    mutationOptions({
      mutationFn: ({ tastingId }: TastingToDelete) => callApi(tastingsApi.deleteTasting(tastingId)),
      onSuccess: async (_deleted, { tastingId, cabinetId }) => {
        forgetShownDram(tastingId);
        queryClient.removeQueries({
          queryKey: tastingQueries.detail(tastingId).queryKey,
        });
        await outdateList(queryClient, cabinetId);
      },
    }),
};
