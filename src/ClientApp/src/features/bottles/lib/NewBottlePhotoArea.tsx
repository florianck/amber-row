import { useTranslation } from "react-i18next";
import { useConnection } from "../../../components/connection";
import { type NewBottlePhoto, takeNewBottlePhoto, useNewBottlePhoto } from "../newBottlePhoto";
import { PhotoPicker } from "./PhotoPicker";

const stage =
  "relative flex h-62.5 items-center justify-center overflow-hidden bg-[radial-gradient(70%_75%_at_50%_85%,#4d3010,#14120f_82%)]";

function PhotoStatus({ photo }: { photo: NewBottlePhoto }) {
  const { t } = useTranslation("bottles");
  if (photo.status === "refused") {
    return (
      <p role="alert" className="px-5 pt-2.5 text-[13.5px] text-danger">
        {t(photo.problem)}
      </p>
    );
  }
  return (
    <output className="block px-5 pt-2.5 text-[13px] text-muted empty:hidden">
      {photo.status === "uploading" ? t("photo.uploading") : null}
    </output>
  );
}

function pick(photo: File) {
  void takeNewBottlePhoto(photo);
}

export function NewBottlePhotoArea() {
  const { t } = useTranslation("bottles");
  const photo = useNewBottlePhoto();
  const connection = useConnection();
  return (
    <section aria-label={t("photo.section")} className="mt-3">
      {photo.status === "none" ? (
        <PhotoPicker
          label={t("photo.add")}
          onPicked={pick}
          disabled={connection.offline}
          describedBy={connection.describedBy}
          className={`${stage} w-full text-sm text-muted focus-visible:shadow-focus`}
        >
          <span aria-hidden="true">＋&nbsp;</span>
          {t("photo.add")}
        </PhotoPicker>
      ) : (
        <div className={stage}>
          <img src={photo.preview} alt={t("photo.preview")} className="h-full w-full object-contain" />
          <PhotoPicker
            label={t("photo.replace")}
            onPicked={pick}
            disabled={connection.offline}
            describedBy={connection.describedBy}
            className="absolute top-2.5 right-4.5 touch-target rounded-pill bg-black/55 px-3 py-1.75 text-[12.5px] font-semibold focus-visible:shadow-focus"
          >
            {t("photo.replace")}
          </PhotoPicker>
        </div>
      )}
      {connection.hint}
      <PhotoStatus photo={photo} />
    </section>
  );
}
