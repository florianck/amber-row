import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import type { Bottle } from "../../../apiClient/generated/data-contracts";
import { buttonVariants } from "../../../components/button";
import { useConnection } from "../../../components/connection";
import { CropPhotoDialog, createCropDialogHandle } from "./CropPhotoDialog";
import { problemMessage } from "./messages";
import { PhotoPicker } from "./PhotoPicker";
import { PhotoTile } from "./PhotoTile";
import { usePhotoChanges } from "./usePhotoChanges";

const maximumPhotos = 3;

interface AddPhotoProps {
  adding: boolean;
  disabled: boolean;
  describedBy: string | undefined;
  onPicked: (photo: File) => void;
}

function AddPhoto({ adding, disabled, describedBy, onPicked }: AddPhotoProps) {
  const { t } = useTranslation("bottles");
  return (
    <PhotoPicker
      label={t("photo.add")}
      onPicked={onPicked}
      disabled={disabled}
      describedBy={describedBy}
      className={buttonVariants({ variant: "secondary", size: "sm", className: "w-full aria-disabled:opacity-50" })}
    >
      {adding ? t("photo.adding") : t("photo.add")}
    </PhotoPicker>
  );
}

export function BottlePhotos({ bottle }: { bottle: Bottle }) {
  const { t } = useTranslation("bottles");
  const changes = usePhotoChanges(bottle.id);
  const connection = useConnection();
  const disabled = changes.pending || connection.offline;
  const cropDialog = useMemo(() => createCropDialogHandle(), []);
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
            cropping={changes.cropping === photo.key}
            connection={connection}
            cropDialog={cropDialog}
            onStar={() => {
              changes.star(photo.key);
            }}
            onRemove={() => {
              changes.remove(photo.key);
            }}
          />
        ))}
      </ul>
      {bottle.photos.length >= maximumPhotos ? null : (
        <AddPhoto
          adding={changes.adding}
          disabled={disabled}
          describedBy={connection.describedBy}
          onPicked={changes.add}
        />
      )}
      <CropPhotoDialog handle={cropDialog} bottleName={bottle.name} onCrop={changes.crop} />
      {connection.hint}
      {changes.failure === null ? null : (
        <p role="alert" className="text-center text-[13.5px] text-danger">
          {t(problemMessage(changes.failure))}
        </p>
      )}
    </section>
  );
}
