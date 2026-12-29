import { type QueryClient, mutationOptions } from "@tanstack/react-query";
import { bottlesApi } from "../../apiClient/apiClient";
import { callApi } from "../../apiClient/appError";
import type { Bottle, BottleChanges, NewBottle } from "../../apiClient/generated/data-contracts";
import { answered, outdated } from "../../state/changes";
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

async function outdateCabinets(queryClient: QueryClient, ...cabinetIds: string[]) {
  await Promise.all(
    [...new Set(cabinetIds)].flatMap((cabinetId) => [
      outdated(queryClient, { queryKey: bottleQueries.list(cabinetId).queryKey }),
      outdated(queryClient, { queryKey: menuQueries.detail(cabinetId).queryKey }),
    ]),
  );
}

async function cacheBottle(queryClient: QueryClient, changed: Bottle, ...leftCabinetIds: string[]) {
  await answered(queryClient, bottleQueries.detail(changed.id).queryKey, changed);
  await outdateCabinets(queryClient, ...leftCabinetIds, changed.cabinetId);
}

export const bottleMutations = {
  add: (queryClient: QueryClient) =>
    mutationOptions({
      mutationFn: ({ cabinetId, bottle }: BottleToAdd) => callApi(bottlesApi.addBottle(cabinetId, bottle)),
      onSuccess: (added) => cacheBottle(queryClient, added),
    }),
  edit: (queryClient: QueryClient) =>
    mutationOptions({
      mutationFn: ({ bottleId, changes }: BottleToEdit) => callApi(bottlesApi.editBottle(bottleId, changes)),
      onSuccess: (edited, { cabinetId }) => cacheBottle(queryClient, edited, cabinetId),
    }),
  delete: (queryClient: QueryClient) =>
    mutationOptions({
      mutationFn: ({ bottleId }: BottleToDelete) => callApi(bottlesApi.deleteBottle(bottleId)),
      onSuccess: async (_deleted, { bottleId, cabinetId }) => {
        queryClient.removeQueries({ queryKey: bottleQueries.detail(bottleId).queryKey });
        await outdateCabinets(queryClient, cabinetId);
      },
    }),
  addPhoto: (queryClient: QueryClient) =>
    mutationOptions({
      mutationFn: async ({ bottleId, photo }: PhotoToAdd) =>
        callApi(bottlesApi.addBottlePhoto(bottleId, { key: await storePhoto(photo) })),
      onSuccess: (changed) => cacheBottle(queryClient, changed),
    }),
  markAsMainPhoto: (queryClient: QueryClient) =>
    mutationOptions({
      mutationFn: ({ bottleId, key }: PhotoOfABottle) => callApi(bottlesApi.markBottleMainPhoto(bottleId, { key })),
      onSuccess: (changed) => cacheBottle(queryClient, changed),
    }),
  cropPhoto: (queryClient: QueryClient) =>
    mutationOptions({
      mutationFn: async ({ bottleId, key, source, crop }: PhotoToCrop) =>
        callApi(
          bottlesApi.replaceBottlePhoto(bottleId, key, {
            key: await uploadPhoto(await renderCrop(await loadStoredPhoto(source), crop)),
          }),
        ),
      onSuccess: (changed) => cacheBottle(queryClient, changed),
    }),
  removePhoto: (queryClient: QueryClient) =>
    mutationOptions({
      mutationFn: ({ bottleId, key }: PhotoOfABottle) => callApi(bottlesApi.removeBottlePhoto(bottleId, key)),
      onSuccess: (changed) => cacheBottle(queryClient, changed),
    }),
};
