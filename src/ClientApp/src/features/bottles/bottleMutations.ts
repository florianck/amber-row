import { type QueryClient, mutationOptions } from "@tanstack/react-query";
import { bottlesApi } from "../../apiClient/apiClient";
import { callApi } from "../../apiClient/appError";
import type { BottleChanges, NewBottle } from "../../apiClient/generated/data-contracts";
import { bottleQueries } from "./bottleQueries";

interface BottleToAdd {
  cabinetId: string;
  bottle: NewBottle;
}

interface BottleToEdit {
  bottleId: string;
  changes: BottleChanges;
}

export const bottleMutations = {
  add: (queryClient: QueryClient) =>
    mutationOptions({
      mutationFn: ({ cabinetId, bottle }: BottleToAdd) => callApi(bottlesApi.addBottle(cabinetId, bottle)),
      onSuccess: async (added) => {
        queryClient.setQueryData(bottleQueries.detail(added.id).queryKey, added);
        await queryClient.invalidateQueries({ queryKey: bottleQueries.list(added.cabinetId).queryKey });
      },
    }),
  edit: (queryClient: QueryClient) =>
    mutationOptions({
      mutationFn: ({ bottleId, changes }: BottleToEdit) => callApi(bottlesApi.editBottle(bottleId, changes)),
      onSuccess: async (edited) => {
        queryClient.setQueryData(bottleQueries.detail(edited.id).queryKey, edited);
        await queryClient.invalidateQueries({ queryKey: bottleQueries.list(edited.cabinetId).queryKey });
      },
    }),
};
