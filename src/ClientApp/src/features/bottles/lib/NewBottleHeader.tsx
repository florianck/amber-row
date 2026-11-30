import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";

export function NewBottleHeader({ cabinetId, cabinetName }: { cabinetId: string; cabinetName: string }) {
  const { t } = useTranslation("bottles");
  return (
    <header className="grid grid-cols-[40px_1fr_40px] items-center gap-2 px-5 pt-3">
      <Link
        to="/cabinets/$cabinetId"
        params={{ cabinetId }}
        aria-label={t("form.close")}
        className="flex size-10 items-center justify-center rounded-full border border-line bg-surface text-[17px] focus-visible:shadow-focus"
      >
        <span aria-hidden="true">✕</span>
      </Link>
      <div className="text-center">
        <h1 className="font-display text-xl font-bold">{t("form.heading")}</h1>
        <p className="text-[13px] text-muted">{t("form.inCabinet", { cabinet: cabinetName })}</p>
      </div>
    </header>
  );
}
