import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { Glass } from "./GlassRow";

export function TastingEntryCard({ cabinetId }: { cabinetId: string }) {
  const { t } = useTranslation("tastings");
  return (
    <Link
      to="/cabinets/$cabinetId/tastings"
      params={{ cabinetId }}
      className="mx-5 mt-3 flex items-center gap-3.5 rounded-field border border-amber/45 bg-linear-to-r from-amber/16 to-surface px-4 py-3 focus-visible:shadow-focus"
    >
      <span className="flex w-7 flex-none justify-center">
        <Glass tone={3} state="full" height={44} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-display text-[17px]/snug font-bold text-amber-hi">{t("entry.title")}</span>{" "}
        <span className="block text-[12.5px] text-muted">{t("entry.explanation")}</span>
      </span>
      <span aria-hidden="true" className="text-xl text-amber">
        ›
      </span>
    </Link>
  );
}
