import { Link, useNavigate } from "@tanstack/react-router";
import type { ReactElement, ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Sheet, SheetContent, SheetTrigger } from "../../../components/sheet";
import { takeNewBottlePhotos } from "../newBottlePhotos";
import { PhotoPicker } from "./PhotoPicker";

const option = "flex w-full items-center gap-3.5 rounded-field bg-raised p-3.5 text-left";

function OptionText({ icon, label, hint }: { icon: string; label: string; hint: string }) {
  return (
    <>
      <span
        aria-hidden="true"
        className="flex size-10.5 flex-none items-center justify-center rounded-xl bg-bg text-[19px] text-amber-hi"
      >
        {icon}
      </span>
      <span className="flex flex-col">
        <span className="text-[15.5px] font-semibold">{label}</span>
        <span className="text-[12.5px] text-muted">{hint}</span>
      </span>
    </>
  );
}

function Options({ children }: { children: ReactNode }) {
  return <ul className="flex flex-col gap-2">{children}</ul>;
}

export function AddBottleSheet({ cabinetId, trigger }: { cabinetId: string; trigger: ReactElement }) {
  const { t } = useTranslation("bottles");
  const navigate = useNavigate();
  return (
    <Sheet>
      <SheetTrigger render={trigger} />
      <SheetContent title={t("addSheet.title")} description={t("addSheet.description")}>
        <Options>
          <li>
            <Link
              to="/bottles/new/camera"
              search={{ cabinet: cabinetId }}
              className={`${option} focus-visible:shadow-focus`}
            >
              <OptionText icon="◎" label={t("addSheet.takePhoto")} hint={t("addSheet.takePhotoHint")} />
            </Link>
          </li>
          <li>
            <PhotoPicker
              label={t("addSheet.choosePhoto")}
              multiple
              onPicked={(photos) => {
                void takeNewBottlePhotos(photos);
                void navigate({ to: "/bottles/new", search: { cabinet: cabinetId } });
              }}
              className={`${option} focus-visible:shadow-focus`}
            >
              <OptionText icon="▧" label={t("addSheet.choosePhoto")} hint={t("addSheet.choosePhotoHint")} />
            </PhotoPicker>
          </li>
          <li>
            <Link to="/bottles/new" search={{ cabinet: cabinetId }} className={`${option} focus-visible:shadow-focus`}>
              <OptionText icon="✎" label={t("addSheet.withoutPhoto")} hint={t("addSheet.withoutPhotoHint")} />
            </Link>
          </li>
        </Options>
      </SheetContent>
    </Sheet>
  );
}
