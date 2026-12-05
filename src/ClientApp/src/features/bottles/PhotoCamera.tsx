import { Link, useNavigate } from "@tanstack/react-router";
import { type RefObject, useRef } from "react";
import { useTranslation } from "react-i18next";
import { Camera, type CameraHandle } from "./lib/Camera";
import { PhotoPicker } from "./lib/PhotoPicker";
import { takeNewBottlePhoto } from "./newBottlePhoto";

function Viewfinder({ camera }: { camera: RefObject<CameraHandle | null> }) {
  const { t } = useTranslation("bottles");
  return (
    <div className="relative flex flex-1 items-center justify-center overflow-hidden bg-[radial-gradient(60%_50%_at_50%_55%,#3a2a18,#0b0907_80%)]">
      <Camera
        ref={camera}
        label={t("camera.heading")}
        className="absolute inset-0 size-full"
        unavailable={<p className="mx-8 text-center text-[15px] text-[#f0e4d0]">{t("camera.unavailable")}</p>}
      />
      <p className="absolute inset-x-0 top-[calc(1.5rem+env(safe-area-inset-top))] text-center text-sm text-[#f0e4d0]">
        {t("camera.hint")}
        <small className="block text-[12.5px] text-[#a99c8a]">{t("camera.oneBottle")}</small>
      </p>
      <div
        aria-hidden="true"
        className="pointer-events-none relative h-[min(430px,62vh)] w-[min(210px,30vh)] rounded-[26px] border-2 border-[rgb(246_196_122/0.85)]"
      />
    </div>
  );
}

export function PhotoCamera({ cabinetId }: { cabinetId: string }) {
  const { t } = useTranslation("bottles");
  const navigate = useNavigate();
  const camera = useRef<CameraHandle>(null);
  const openTheForm = (photo: Blob) => {
    void takeNewBottlePhoto(photo);
    void navigate({ to: "/bottles/new", search: { cabinet: cabinetId } });
  };
  const shoot = async () => {
    const photo = (await camera.current?.capture()) ?? null;
    if (photo !== null) {
      openTheForm(photo);
    }
  };
  return (
    <main className="fixed inset-0 flex flex-col bg-[#050505]">
      <h1 className="sr-only">{t("camera.heading")}</h1>
      <Viewfinder camera={camera} />
      <div className="flex h-[calc(10rem+env(safe-area-inset-bottom))] items-center justify-around pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
        <Link
          to="/cabinets/$cabinetId"
          params={{ cabinetId }}
          className="flex min-h-11 w-20 items-center justify-center text-center text-sm text-[#ddd] focus-visible:shadow-focus"
        >
          {t("camera.cancel")}
        </Link>
        <button
          type="button"
          aria-label={t("camera.shutter")}
          onClick={() => {
            void shoot();
          }}
          className="flex size-19.5 items-center justify-center rounded-full border-4 border-white focus-visible:shadow-focus"
        >
          <span aria-hidden="true" className="size-15.5 rounded-full bg-white" />
        </button>
        <PhotoPicker
          label={t("camera.libraryLabel")}
          onPicked={openTheForm}
          className="flex min-h-11 w-20 items-center justify-center text-center text-sm text-[#ddd] focus-visible:shadow-focus"
        >
          <span className="sr-only">{t("camera.libraryLabel")}</span>
          <span aria-hidden="true">{t("camera.library")}</span>
        </PhotoPicker>
      </div>
    </main>
  );
}
