import { useTranslation } from "react-i18next";
import { AddBottleSheet } from "./lib/AddBottleSheet";

export function AddBottleButton({ cabinetId }: { cabinetId: string }) {
  const { t } = useTranslation("bottles");
  return (
    <AddBottleSheet
      cabinetId={cabinetId}
      trigger={
        <button
          type="button"
          aria-label={t("addSheet.open")}
          className="-mt-4.5 flex size-15.5 cursor-pointer items-center justify-center justify-self-center rounded-full bg-linear-to-b from-amber-hi to-amber text-[34px]/none text-on-amber shadow-glow focus-visible:shadow-focus"
        >
          <span aria-hidden="true">＋</span>
        </button>
      }
    />
  );
}
