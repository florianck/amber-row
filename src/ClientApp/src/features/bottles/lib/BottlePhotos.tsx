import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import type { Bottle, BottlePhoto } from "../../../apiClient/generated/data-contracts";
import { buttonVariants } from "../../../components/button";
import { type Connection, useConnection } from "../../../components/connection";
import { Photo } from "../../../components/photo";
import { bottleMutations } from "../bottleMutations";
import { problemMessage } from "./messages";
import { PhotoPicker } from "./PhotoPicker";
import { maximumPhotos, PhotoTileControls } from "./PhotoTiles";

interface PhotoTileProps {
  bottle: Bottle;
  photo: BottlePhoto;
  position: number;
  disabled: boolean;
  connection: Connection;
  onStar: () => void;
  onRemove: () => void;
}

function PhotoTile({ bottle, photo, position, disabled, connection, onStar, onRemove }: PhotoTileProps) {
  const { t } = useTranslation("bottles");
  return (
    <li className="relative">
      <Photo
        src={photo.url}
        alt={t("photo.numbered", { position, name: bottle.name })}
        className="h-40 w-full rounded-card bg-surface object-contain"
      />
      <PhotoTileControls
        position={position}
        main={photo.main}
        starDisabled={disabled}
        removeDisabled={disabled}
        describedBy={connection.describedBy}
        onStar={onStar}
        onRemove={onRemove}
      />
    </li>
  );
}

function usePhotoChanges() {
  const queryClient = useQueryClient();
  const add = useMutation(bottleMutations.addPhoto(queryClient));
  const star = useMutation(bottleMutations.markAsMainPhoto(queryClient));
  const remove = useMutation(bottleMutations.removePhoto(queryClient));
  const changes = [add, star, remove];
  const resetAllBut = (kept: (typeof changes)[number]) => {
    for (const change of changes) {
      if (change !== kept) {
        change.reset();
      }
    }
  };
  return {
    adding: add.isPending,
    pending: changes.some((change) => change.isPending),
    failure: add.error ?? star.error ?? remove.error,
    add: (bottleId: string, photo: Blob) => {
      resetAllBut(add);
      add.mutate({ bottleId, photo });
    },
    star: (bottleId: string, key: string) => {
      resetAllBut(star);
      star.mutate({ bottleId, key });
    },
    remove: (bottleId: string, key: string) => {
      resetAllBut(remove);
      remove.mutate({ bottleId, key });
    },
  };
}

export function BottlePhotos({ bottle }: { bottle: Bottle }) {
  const { t } = useTranslation("bottles");
  const changes = usePhotoChanges();
  const connection = useConnection();
  const disabled = changes.pending || connection.offline;
  return (
    <section aria-label={t("photo.photos")} className="mt-2.5 flex flex-col gap-2.5">
      <ul className="grid grid-cols-3 gap-2 empty:hidden">
        {bottle.photos.map((photo, index) => (
          <PhotoTile
            key={photo.key}
            bottle={bottle}
            photo={photo}
            position={index + 1}
            disabled={disabled}
            connection={connection}
            onStar={() => {
              changes.star(bottle.id, photo.key);
            }}
            onRemove={() => {
              changes.remove(bottle.id, photo.key);
            }}
          />
        ))}
      </ul>
      {bottle.photos.length >= maximumPhotos ? null : (
        <PhotoPicker
          label={t("photo.add")}
          onPicked={(photos) => {
            for (const photo of photos) {
              changes.add(bottle.id, photo);
            }
          }}
          disabled={disabled}
          describedBy={connection.describedBy}
          className={buttonVariants({ variant: "secondary", size: "sm", className: "w-full aria-disabled:opacity-50" })}
        >
          {changes.adding ? t("photo.adding") : t("photo.add")}
        </PhotoPicker>
      )}
      {connection.hint}
      {changes.failure === null ? null : (
        <p role="alert" className="text-center text-[13.5px] text-danger">
          {t(problemMessage(changes.failure))}
        </p>
      )}
    </section>
  );
}
