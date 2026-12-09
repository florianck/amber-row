import { useMutation, useQueryClient } from "@tanstack/react-query";
import { bottleMutations } from "../bottleMutations";
import type { PhotoCrop } from "../cropGeometry";
import type { PhotoToCrop } from "./CropPhotoDialog";

export function usePhotoChanges(bottleId: string) {
  const queryClient = useQueryClient();
  const add = useMutation(bottleMutations.addPhoto(queryClient));
  const star = useMutation(bottleMutations.markAsMainPhoto(queryClient));
  const remove = useMutation(bottleMutations.removePhoto(queryClient));
  const crop = useMutation(bottleMutations.cropPhoto(queryClient));
  const changes = [add, star, remove, crop];
  const resetAllBut = (kept: (typeof changes)[number]) => {
    for (const change of changes) {
      if (change !== kept) {
        change.reset();
      }
    }
  };
  return {
    adding: add.isPending,
    cropping: crop.isPending ? crop.variables.key : null,
    pending: changes.some((change) => change.isPending),
    failure: add.error ?? star.error ?? remove.error ?? crop.error,
    add: (photo: Blob) => {
      resetAllBut(add);
      add.mutate({ bottleId, photo });
    },
    star: (key: string) => {
      resetAllBut(star);
      star.mutate({ bottleId, key });
    },
    remove: (key: string) => {
      resetAllBut(remove);
      remove.mutate({ bottleId, key });
    },
    crop: (photo: PhotoToCrop, area: PhotoCrop) => {
      resetAllBut(crop);
      crop.mutate({ bottleId, key: photo.key, source: photo.url, crop: area });
    },
  };
}
