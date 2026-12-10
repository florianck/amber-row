import { Dialog } from "@base-ui/react/dialog";
import { useTranslation } from "react-i18next";
import type { CropDialogHandle, PhotoToCrop } from "./CropPhotoDialog";

export const maximumPhotos = 3;

interface PhotoTileControlsProps {
  position: number;
  main: boolean;
  starDisabled: boolean;
  removeDisabled: boolean;
  describedBy: string | undefined;
  onStar: () => void;
  onRemove: () => void;
}

export function PhotoTileControls({
  position,
  main,
  starDisabled,
  removeDisabled,
  describedBy,
  onStar,
  onRemove,
}: PhotoTileControlsProps) {
  const { t } = useTranslation("bottles");
  return (
    <div className="absolute inset-x-1.5 top-1.5 flex justify-between">
      <button
        type="button"
        aria-pressed={main}
        aria-disabled={starDisabled}
        aria-describedby={describedBy}
        aria-label={t("photo.star", { position })}
        className="flex size-9 items-center justify-center rounded-full bg-bg/80 text-lg text-muted aria-disabled:opacity-50 aria-pressed:text-amber"
        onClick={() => {
          if (!starDisabled && !main) {
            onStar();
          }
        }}
      >
        ★
      </button>
      <button
        type="button"
        aria-disabled={removeDisabled}
        aria-describedby={describedBy}
        aria-label={t("photo.remove", { position })}
        className="flex size-9 items-center justify-center rounded-full bg-bg/80 text-lg text-muted aria-disabled:opacity-50"
        onClick={() => {
          if (!removeDisabled) {
            onRemove();
          }
        }}
      >
        ×
      </button>
    </div>
  );
}

interface CropTriggerProps {
  photo: PhotoToCrop;
  position: number;
  disabled: boolean;
  describedBy: string | undefined;
  cropDialog: CropDialogHandle;
}

export function CropTrigger({ photo, position, disabled, describedBy, cropDialog }: CropTriggerProps) {
  const { t } = useTranslation("bottles");
  return (
    <Dialog.Trigger
      handle={cropDialog}
      payload={photo}
      aria-disabled={disabled}
      aria-describedby={describedBy}
      aria-label={t("photo.crop", { position })}
      className="absolute inset-x-1.5 bottom-1.5 min-h-9 rounded-pill bg-bg/80 px-2 text-[12.5px] font-semibold text-text focus-visible:shadow-focus aria-disabled:opacity-50"
      onClick={(event) => {
        if (disabled) {
          event.preventBaseUIHandler();
        }
      }}
    >
      {t("crop.open")}
    </Dialog.Trigger>
  );
}
