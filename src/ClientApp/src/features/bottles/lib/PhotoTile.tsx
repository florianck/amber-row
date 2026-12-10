import { useTranslation } from "react-i18next";
import type { Bottle, BottlePhoto } from "../../../apiClient/generated/data-contracts";
import type { Connection } from "../../../components/connection";
import { Photo } from "../../../components/photo";
import type { CropDialogHandle } from "./CropPhotoDialog";
import { CropTrigger, PhotoTileControls } from "./PhotoTiles";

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

export function PhotoTile({ bottle, cropping, ...tile }: PhotoTileProps) {
  const { t } = useTranslation("bottles");
  return (
    <li className="relative" aria-busy={cropping}>
      <Photo
        src={tile.photo.url}
        alt={t("photo.numbered", { position: tile.position, name: bottle.name })}
        className="h-40 w-full rounded-card bg-surface object-contain"
      />
      <PhotoTileControls
        position={tile.position}
        main={tile.photo.main}
        starDisabled={tile.disabled}
        removeDisabled={tile.disabled}
        describedBy={tile.connection.describedBy}
        onStar={tile.onStar}
        onRemove={tile.onRemove}
      />
      <CropTrigger
        photo={{
          id: tile.photo.key,
          url: tile.photo.url,
          alt: t("photo.numbered", { position: tile.position, name: bottle.name }),
        }}
        position={tile.position}
        disabled={tile.disabled}
        describedBy={tile.connection.describedBy}
        cropDialog={tile.cropDialog}
      />
      {cropping ? (
        <span className="absolute inset-0 flex items-center justify-center rounded-card bg-bg/75 px-2 text-center text-[12.5px] text-text motion-safe:animate-pulse">
          {t("photo.cropping", { position: tile.position })}
        </span>
      ) : null}
    </li>
  );
}
