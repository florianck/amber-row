import { useTranslation } from "react-i18next";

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
