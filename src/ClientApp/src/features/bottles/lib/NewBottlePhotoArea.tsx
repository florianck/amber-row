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

const labelBeingRead = (
  <span
    aria-hidden="true"
    className="pointer-events-none absolute inset-0 hidden overflow-hidden group-data-[reading=true]:block"
  >
    <span className="absolute inset-0 bg-[radial-gradient(60%_55%_at_50%_50%,transparent,rgb(15_13_11/0.55))] motion-safe:animate-autofill-breathe" />
    <span className="absolute inset-x-0 top-0 h-2/5 bg-linear-to-b from-transparent via-amber-hi/22 to-transparent mix-blend-screen motion-safe:animate-autofill-scan">
      <span className="absolute inset-x-[18%] top-1/2 h-px bg-linear-to-r from-transparent via-amber-hi to-transparent shadow-[0_0_12px_2px_rgb(246_196_122/0.55)]" />
    </span>
    <span className="absolute inset-y-[14%] left-1/2 aspect-[3/4] -translate-x-1/2">
      <span className="absolute top-0 left-0 size-5 rounded-tl-md border-t-2 border-l-2 border-amber-hi/80" />
      <span className="absolute top-0 right-0 size-5 rounded-tr-md border-t-2 border-r-2 border-amber-hi/80" />
      <span className="absolute bottom-0 left-0 size-5 rounded-bl-md border-b-2 border-l-2 border-amber-hi/80" />
      <span className="absolute right-0 bottom-0 size-5 rounded-br-md border-r-2 border-b-2 border-amber-hi/80" />
    </span>
  </span>
);

function pick(photo: File) {
  void takeNewBottlePhoto(photo);
}

export function NewBottlePhotoArea({ beingRead }: { beingRead: boolean }) {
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
        <div data-reading={beingRead} className={`group ${stage}`}>
          <img src={photo.preview} alt={t("photo.preview")} className="h-full w-full object-contain" />
          {labelBeingRead}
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
