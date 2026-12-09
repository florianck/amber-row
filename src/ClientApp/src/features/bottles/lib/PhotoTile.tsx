import { Dialog } from "@base-ui/react/dialog";
import { useTranslation } from "react-i18next";
import type { Bottle, BottlePhoto } from "../../../apiClient/generated/data-contracts";
import type { Connection } from "../../../components/connection";
import { Photo } from "../../../components/photo";
import type { CropDialogHandle } from "./CropPhotoDialog";

interface PhotoTileProps {
  bottle: Bottle;
  photo: BottlePhoto;
  position: number;
  disabled: boolean;
  cropping: boolean;
  connection: Connection;
  cropDialog: CropDialogHandle;
  onStar: () => void;
  onRemove: () => void;
}

type PhotoActionsProps = Pick<PhotoTileProps, "photo" | "position" | "disabled" | "connection" | "onStar" | "onRemove">;

function PhotoActions({ photo, position, disabled, connection, onStar, onRemove }: PhotoActionsProps) {
  const { t } = useTranslation("bottles");
  return (
    <div className="absolute inset-x-1.5 top-1.5 flex justify-between">
      <button
        type="button"
        aria-pressed={photo.main}
        aria-disabled={disabled}
        aria-describedby={connection.describedBy}
        aria-label={t("photo.star", { position })}
        className="flex size-9 items-center justify-center rounded-full bg-bg/80 text-lg text-muted aria-disabled:opacity-50 aria-pressed:text-amber"
        onClick={() => {
          if (!disabled && !photo.main) {
            onStar();
          }
        }}
      >
        ★
      </button>
      <button
        type="button"
        aria-disabled={disabled}
        aria-describedby={connection.describedBy}
        aria-label={t("photo.remove", { position })}
        className="flex size-9 items-center justify-center rounded-full bg-bg/80 text-lg text-muted aria-disabled:opacity-50"
        onClick={() => {
          if (!disabled) {
            onRemove();
          }
        }}
      >
        ×
      </button>
    </div>
  );
}

type CropTriggerProps = Pick<PhotoTileProps, "photo" | "position" | "disabled" | "connection" | "cropDialog">;

function CropTrigger({ photo, position, disabled, connection, cropDialog }: CropTriggerProps) {
  const { t } = useTranslation("bottles");
  return (
    <Dialog.Trigger
      handle={cropDialog}
      payload={{ key: photo.key, url: photo.url, position }}
      aria-disabled={disabled}
      aria-describedby={connection.describedBy}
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

export function PhotoTile({ bottle, cropping, ...tile }: PhotoTileProps) {
  const { t } = useTranslation("bottles");
  return (
    <li className="relative" aria-busy={cropping}>
      <Photo
        src={tile.photo.url}
        alt={t("photo.numbered", { position: tile.position, name: bottle.name })}
        className="h-40 w-full rounded-card bg-surface object-contain"
      />
      <PhotoActions {...tile} />
      <CropTrigger {...tile} />
      {cropping ? (
        <span className="absolute inset-0 flex items-center justify-center rounded-card bg-bg/75 px-2 text-center text-[12.5px] text-text motion-safe:animate-pulse">
          {t("photo.cropping", { position: tile.position })}
        </span>
      ) : null}
    </li>
  );
}
