import { type QueryClient, mutationOptions } from "@tanstack/react-query";
import { bottlesApi } from "../../apiClient/apiClient";
import { callApi } from "../../apiClient/appError";
import type { BottleChanges, NewBottle } from "../../apiClient/generated/data-contracts";
import { menuQueries } from "../menus/menuQueries";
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

async function refetchCabinet(queryClient: QueryClient, cabinetId: string) {
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: bottleQueries.list(cabinetId).queryKey }),
    queryClient.invalidateQueries({ queryKey: menuQueries.detail(cabinetId).queryKey }),
  ]);
}

export const bottleMutations = {
  add: (queryClient: QueryClient) =>
    mutationOptions({
      mutationFn: ({ cabinetId, bottle }: BottleToAdd) => callApi(bottlesApi.addBottle(cabinetId, bottle)),
      onSuccess: async (added) => {
        queryClient.setQueryData(bottleQueries.detail(added.id).queryKey, added);
        await refetchCabinet(queryClient, added.cabinetId);
      },
    }),
  edit: (queryClient: QueryClient) =>
    mutationOptions({
      mutationFn: ({ bottleId, changes }: BottleToEdit) => callApi(bottlesApi.editBottle(bottleId, changes)),
      onSuccess: async (edited) => {
        queryClient.setQueryData(bottleQueries.detail(edited.id).queryKey, edited);
        await refetchCabinet(queryClient, edited.cabinetId);
      },
    }),
  replacePhoto: (queryClient: QueryClient) =>
    mutationOptions({
      mutationFn: async ({ bottleId, photo }: PhotoToReplace) =>
        callApi(bottlesApi.replaceBottlePhoto(bottleId, { key: await storePhoto(photo) })),
      onSuccess: async (replaced) => {
        queryClient.setQueryData(bottleQueries.detail(replaced.id).queryKey, replaced);
        await refetchCabinet(queryClient, replaced.cabinetId);
      },
    }),
};
