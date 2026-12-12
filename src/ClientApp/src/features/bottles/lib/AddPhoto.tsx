import { useTranslation } from "react-i18next";
import { buttonVariants } from "../../../components/button";
import { PhotoPicker } from "./PhotoPicker";

interface AddPhotoProps {
  adding: boolean;
  disabled: boolean;
  describedBy: string | undefined;
  onPicked: (photo: File) => void;
}

export function AddPhoto({ adding, disabled, describedBy, onPicked }: AddPhotoProps) {
  const { t } = useTranslation("bottles");
  return (
    <PhotoPicker
      label={t("photo.add")}
      onPicked={(photos) => {
        for (const photo of photos) {
          onPicked(photo);
        }
      }}
      disabled={disabled}
      describedBy={describedBy}
      className={buttonVariants({ variant: "secondary", size: "sm", className: "w-full aria-disabled:opacity-50" })}
    >
      {adding ? t("photo.adding") : t("photo.add")}
    </PhotoPicker>
  );
}
