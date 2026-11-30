import { type QueryClient, mutationOptions } from "@tanstack/react-query";
import { bottlesApi } from "../../apiClient/apiClient";
import { callApi } from "../../apiClient/appError";
import type { BottleChanges, NewBottle } from "../../apiClient/generated/data-contracts";
import { bottleQueries } from "./bottleQueries";
import { storePhoto } from "./lib/storePhoto";

interface PhotoToReplace {
  bottleId: string;
  photo: Blob;
}

interface BottleToAdd {
  cabinetId: string;
  bottle: NewBottle;
}

interface BottleToEdit {
  bottleId: string;
  changes: BottleChanges;
}

interface BottleToDelete {
  bottleId: string;
  cabinetId: string;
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
        const before = queryClient.getQueryData(bottleQueries.detail(edited.id).queryKey);
        queryClient.setQueryData(bottleQueries.detail(edited.id).queryKey, edited);
        const cabinetIds = new Set([before?.cabinetId ?? edited.cabinetId, edited.cabinetId]);
        await Promise.all(
          [...cabinetIds].map((cabinetId) =>
            queryClient.invalidateQueries({ queryKey: bottleQueries.list(cabinetId).queryKey }),
          ),
        );
      },
    }),
  delete: (queryClient: QueryClient) =>
    mutationOptions({
      mutationFn: ({ bottleId }: BottleToDelete) => callApi(bottlesApi.deleteBottle(bottleId)),
      onSuccess: async (_deleted, { bottleId, cabinetId }) => {
        queryClient.removeQueries({ queryKey: bottleQueries.detail(bottleId).queryKey });
        await queryClient.invalidateQueries({ queryKey: bottleQueries.list(cabinetId).queryKey });
      },
    }),
  replacePhoto: (queryClient: QueryClient) =>
    mutationOptions({
      mutationFn: async ({ bottleId, photo }: PhotoToReplace) =>
        callApi(bottlesApi.replaceBottlePhoto(bottleId, { key: await storePhoto(photo) })),
      onSuccess: async (replaced) => {
        queryClient.setQueryData(bottleQueries.detail(replaced.id).queryKey, replaced);
        await queryClient.invalidateQueries({ queryKey: bottleQueries.list(replaced.cabinetId).queryKey });
      },
    }),
};
