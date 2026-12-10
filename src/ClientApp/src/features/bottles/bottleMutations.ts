import { type QueryClient, mutationOptions } from "@tanstack/react-query";
import { bottlesApi } from "../../apiClient/apiClient";
import { callApi } from "../../apiClient/appError";
import type { Bottle, BottleChanges, NewBottle } from "../../apiClient/generated/data-contracts";
import { menuQueries } from "../menus/menuQueries";
import { bottleQueries } from "./bottleQueries";
import type { PhotoCrop } from "./cropGeometry";
import { loadStoredPhoto, renderCrop } from "./lib/renderCrop";
import { storePhoto, uploadPhoto } from "./lib/storePhoto";

interface PhotoToAdd {
  bottleId: string;
  photo: Blob;
}

interface PhotoOfABottle {
  bottleId: string;
  key: string;
}

interface PhotoToCrop extends PhotoOfABottle {
  source: string;
  crop: PhotoCrop;
}

interface BottleToAdd {
  cabinetId: string;
  bottle: NewBottle;
}

interface BottleToEdit {
  bottleId: string;
  cabinetId: string;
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

async function cachePhotos(queryClient: QueryClient, changed: Bottle) {
  queryClient.setQueryData(bottleQueries.detail(changed.id).queryKey, changed);
  await refetchCabinets(queryClient, changed.cabinetId);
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
      onSuccess: async (edited, { cabinetId }) => {
        queryClient.setQueryData(bottleQueries.detail(edited.id).queryKey, edited);
        await refetchCabinets(queryClient, cabinetId, edited.cabinetId);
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
  addPhoto: (queryClient: QueryClient) =>
    mutationOptions({
      mutationFn: async ({ bottleId, photo }: PhotoToAdd) =>
        callApi(bottlesApi.addBottlePhoto(bottleId, { key: await storePhoto(photo) })),
      onSuccess: (changed) => cachePhotos(queryClient, changed),
    }),
  markAsMainPhoto: (queryClient: QueryClient) =>
    mutationOptions({
      mutationFn: ({ bottleId, key }: PhotoOfABottle) => callApi(bottlesApi.markBottleMainPhoto(bottleId, { key })),
      onSuccess: (changed) => cachePhotos(queryClient, changed),
    }),
  cropPhoto: (queryClient: QueryClient) =>
    mutationOptions({
      mutationFn: async ({ bottleId, key, source, crop }: PhotoToCrop) =>
        callApi(
          bottlesApi.replaceBottlePhoto(bottleId, key, {
            key: await uploadPhoto(await renderCrop(await loadStoredPhoto(source), crop)),
          }),
        ),
      onSuccess: (changed) => cachePhotos(queryClient, changed),
    }),
  removePhoto: (queryClient: QueryClient) =>
    mutationOptions({
      mutationFn: ({ bottleId, key }: PhotoOfABottle) => callApi(bottlesApi.removeBottlePhoto(bottleId, key)),
      onSuccess: (changed) => cachePhotos(queryClient, changed),
    }),
};
