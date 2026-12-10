import { type ReactNode, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { buttonVariants } from "../../../components/button";
import { type Connection, useConnection } from "../../../components/connection";
import {
  cropNewBottlePhoto,
  mainPhotoOf,
  type NewBottlePhoto,
  type NewBottlePhotos,
  removeNewBottlePhoto,
  shownOf,
  starNewBottlePhoto,
  takeNewBottlePhotos,
  useNewBottlePhotos,
} from "../newBottlePhotos";
import { type CropDialogHandle, CropPhotoDialog, createCropDialogHandle } from "./CropPhotoDialog";
import { PhotoPicker } from "./PhotoPicker";
import { CropTrigger, maximumPhotos, PhotoTileControls } from "./PhotoTiles";

const stage =
  "relative flex h-62.5 items-center justify-center overflow-hidden bg-[radial-gradient(70%_75%_at_50%_85%,#4d3010,#14120f_82%)]";

const labelBeingRead = (
  <span
    aria-hidden="true"
    className="pointer-events-none absolute inset-0 hidden overflow-hidden group-data-[reading=true]:block"
  >
    <span className="absolute inset-0 bg-[radial-gradient(60%_55%_at_50%_50%,transparent,rgb(15_13_11/0.55))] motion-safe:animate-autofill-breathe" />
    <span className="absolute inset-0 shadow-[inset_28px_0_36px_-22px_rgb(246_196_122/0.55),inset_-28px_0_36px_-22px_rgb(246_196_122/0.55),inset_0_0_0_1px_rgb(246_196_122/0.18)] motion-safe:animate-autofill-glow" />
    <span className="absolute inset-y-[14%] left-1/2 aspect-[3/4] -translate-x-1/2">
      <span className="absolute top-0 left-0 size-5 rounded-tl-md border-t-2 border-l-2 border-amber-hi/80" />
      <span className="absolute top-0 right-0 size-5 rounded-tr-md border-t-2 border-r-2 border-amber-hi/80" />
      <span className="absolute bottom-0 left-0 size-5 rounded-bl-md border-b-2 border-l-2 border-amber-hi/80" />
      <span className="absolute right-0 bottom-0 size-5 rounded-br-md border-r-2 border-b-2 border-amber-hi/80" />
    </span>
  </span>
);

function take(photos: File[]) {
  void takeNewBottlePhotos(photos);
}

function PhotoStatus({ photo }: { photo: NewBottlePhoto }) {
  const { t } = useTranslation("bottles");
  switch (photo.status) {
    case "uploading": {
      return (
        <output className="absolute inset-x-0 bottom-0 bg-black/55 px-2 py-1.5 text-center text-[12.5px] text-muted">
          {t("photo.uploading")}
        </output>
      );
    }
    case "refused": {
      return (
        <p role="alert" className="absolute inset-x-0 bottom-0 bg-black/70 px-2 py-1.5 text-[12.5px] text-danger">
          {t(photo.problem)}
        </p>
      );
    }
    case "stored": {
      return photo.problem === undefined ? null : (
        <p role="alert" className="absolute inset-x-0 bottom-12 bg-black/70 px-2 py-1.5 text-[12.5px] text-danger">
          {t(photo.problem)}
        </p>
      );
    }
  }
}

interface PhotoSlotProps {
  photo: NewBottlePhoto;
  position: number;
  main: boolean;
  connection: Connection;
  cropDialog: CropDialogHandle;
}

function PhotoSlot({ photo, position, main, connection, cropDialog }: PhotoSlotProps) {
  const { t } = useTranslation("bottles");
  const alt = t("photo.preview", { position });
  return (
    <li aria-label={t("photo.slot", { position })} className={stage}>
      <img src={shownOf(photo)} alt={alt} className="h-full w-full object-contain" />
      <PhotoTileControls
        position={position}
        main={main}
        starDisabled={photo.status !== "stored"}
        removeDisabled={false}
        describedBy={undefined}
        onStar={() => {
          starNewBottlePhoto(photo.preview);
        }}
        onRemove={() => {
          removeNewBottlePhoto(photo.preview);
        }}
      />
      {photo.status === "stored" ? (
        <CropTrigger
          photo={{ id: photo.preview, url: shownOf(photo), alt }}
          position={position}
          disabled={connection.offline}
          describedBy={connection.describedBy}
          cropDialog={cropDialog}
        />
      ) : null}
      <PhotoStatus photo={photo} />
    </li>
  );
}

function PhotoSlots({ state, connection }: { state: NewBottlePhotos; connection: Connection }) {
  const main = mainPhotoOf(state);
  const cropDialog = useMemo(() => createCropDialogHandle(), []);
  return (
    <div className="relative">
      <ul className="grid grid-cols-[repeat(auto-fit,minmax(0,1fr))] gap-0.5">
        {state.photos.map((photo, index) => (
          <PhotoSlot
            key={photo.preview}
            photo={photo}
            position={index + 1}
            main={photo.preview === main}
            connection={connection}
            cropDialog={cropDialog}
          />
        ))}
      </ul>
      {labelBeingRead}
      <CropPhotoDialog
        handle={cropDialog}
        onCrop={(photo, crop) => {
          void cropNewBottlePhoto(photo.id, crop);
        }}
      />
    </div>
  );
}

interface AddPhotosProps {
  connection: Connection;
  className: string;
  children: ReactNode;
}

function AddPhotos({ connection, className, children }: AddPhotosProps) {
  const { t } = useTranslation("bottles");
  return (
    <PhotoPicker
      label={t("photo.add")}
      onPicked={take}
      multiple
      disabled={connection.offline}
      describedBy={connection.describedBy}
      className={className}
    >
      {children}
    </PhotoPicker>
  );
}

export function NewBottlePhotoArea({ beingRead }: { beingRead: boolean }) {
  const { t } = useTranslation("bottles");
  const state = useNewBottlePhotos();
  const connection = useConnection();
  const count = state.photos.length;
  return (
    <section aria-label={t("photo.photos")} data-reading={beingRead} className="group mt-3 flex flex-col gap-2.5">
      {count === 0 ? (
        <AddPhotos connection={connection} className={`${stage} w-full text-sm text-muted focus-visible:shadow-focus`}>
          <span aria-hidden="true">＋&nbsp;</span>
          {t("photo.add")}
        </AddPhotos>
      ) : (
        <PhotoSlots state={state} connection={connection} />
      )}
      {count === 0 || count >= maximumPhotos ? null : (
        <AddPhotos
          connection={connection}
          className={buttonVariants({ variant: "secondary", size: "sm", className: "mx-5 aria-disabled:opacity-50" })}
        >
          {t("photo.add")}
        </AddPhotos>
      )}
      {connection.hint}
      {state.tooMany ? (
        <p role="alert" className="px-5 text-[13.5px] text-danger">
          {t("photo.tooMany")}
        </p>
      ) : null}
    </section>
  );
}
