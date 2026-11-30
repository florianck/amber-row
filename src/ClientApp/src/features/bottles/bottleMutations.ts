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

interface BottleToDelete {
  bottleId: string;
  cabinetId: string;
}

async function refetchCabinets(queryClient: QueryClient, ...cabinetIds: string[]) {
  await Promise.all(
    [...new Set(cabinetIds)].flatMap((cabinetId) => [
      queryClient.invalidateQueries({ queryKey: bottleQueries.list(cabinetId).queryKey }),
      queryClient.invalidateQueries({ queryKey: menuQueries.detail(cabinetId).queryKey }),
    ]),
  );
}

export const bottleMutations = {
  add: (queryClient: QueryClient) =>
    mutationOptions({
      mutationFn: ({ cabinetId, bottle }: BottleToAdd) => callApi(bottlesApi.addBottle(cabinetId, bottle)),
      onSuccess: async (added) => {
        queryClient.setQueryData(bottleQueries.detail(added.id).queryKey, added);
        await refetchCabinets(queryClient, added.cabinetId);
      },
    }),
  edit: (queryClient: QueryClient) =>
    mutationOptions({
      mutationFn: ({ bottleId, changes }: BottleToEdit) => callApi(bottlesApi.editBottle(bottleId, changes)),
      onSuccess: async (edited) => {
        const before = queryClient.getQueryData(bottleQueries.detail(edited.id).queryKey);
        queryClient.setQueryData(bottleQueries.detail(edited.id).queryKey, edited);
        await refetchCabinets(queryClient, before?.cabinetId ?? edited.cabinetId, edited.cabinetId);
      },
    }),
  delete: (queryClient: QueryClient) =>
    mutationOptions({
      mutationFn: ({ bottleId }: BottleToDelete) => callApi(bottlesApi.deleteBottle(bottleId)),
      onSuccess: async (_deleted, { bottleId, cabinetId }) => {
        queryClient.removeQueries({ queryKey: bottleQueries.detail(bottleId).queryKey });
        await refetchCabinets(queryClient, cabinetId);
      },
    }),
  replacePhoto: (queryClient: QueryClient) =>
    mutationOptions({
      mutationFn: async ({ bottleId, photo }: PhotoToReplace) =>
        callApi(bottlesApi.replaceBottlePhoto(bottleId, { key: await storePhoto(photo) })),
      onSuccess: async (replaced) => {
        queryClient.setQueryData(bottleQueries.detail(replaced.id).queryKey, replaced);
        await refetchCabinets(queryClient, replaced.cabinetId);
      },
    }),
};
