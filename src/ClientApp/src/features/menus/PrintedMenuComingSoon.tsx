import { useTranslation } from "react-i18next";

export function PrintedMenuComingSoon() {
  const { t } = useTranslation("menus");
  return (
    <p className="flex items-center gap-3.5 p-3.5 text-muted">
      <span
        aria-hidden="true"
        className="flex size-10.5 flex-none items-center justify-center rounded-xl bg-bg text-[19px]"
      >
        ⎙
      </span>
      <span>
        <b className="block text-[15.5px] font-semibold">{t("sharing.printedMenu")}</b>
        <span className="text-[12.5px]">
          {t("sharing.printedMenuHint")} · {t("sharing.soon")}
        </span>
      </span>
    </p>
  );
}
