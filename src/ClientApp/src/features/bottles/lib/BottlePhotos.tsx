import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import type { Bottle, BottlePhoto } from "../../../apiClient/generated/data-contracts";
import { buttonVariants } from "../../../components/button";
import { type Connection, useConnection } from "../../../components/connection";
import { Photo } from "../../../components/photo";
import { bottleMutations } from "../bottleMutations";
import { problemMessage } from "./messages";
import { PhotoPicker } from "./PhotoPicker";

const maximumPhotos = 3;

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
  const control = "flex size-9 items-center justify-center rounded-full bg-bg/80 text-lg aria-disabled:opacity-50";
  return (
    <li className="relative">
      <Photo
        src={photo.url}
        alt={t("photo.numbered", { position, name: bottle.name })}
        className="h-40 w-full rounded-card bg-surface object-contain"
      />
      <div className="absolute inset-x-1.5 top-1.5 flex justify-between">
        <button
          type="button"
          aria-pressed={photo.main}
          aria-disabled={disabled}
          aria-describedby={connection.describedBy}
          aria-label={t("photo.star", { position })}
          className={`${control} ${photo.main ? "text-amber" : "text-muted"}`}
          onClick={() => {
            if (!disabled && !photo.main) {
              onStar();
            }
          }}
        >
          {photo.main ? "★" : "☆"}
        </button>
        <button
          type="button"
          aria-disabled={disabled}
          aria-describedby={connection.describedBy}
          aria-label={t("photo.remove", { position })}
          className={`${control} text-muted`}
          onClick={() => {
            if (!disabled) {
              onRemove();
            }
          }}
        >
          ×
        </button>
      </div>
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
      {bottle.photos.length === 0 ? null : (
        <ul className="grid grid-cols-3 gap-2">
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
      )}
      {bottle.photos.length >= maximumPhotos ? null : (
        <PhotoPicker
          label={t("photo.add")}
          onPicked={(photo) => {
            changes.add(bottle.id, photo);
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
