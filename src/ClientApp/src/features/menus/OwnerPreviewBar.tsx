import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";

export function OwnerPreviewBar({ cabinetId }: { cabinetId: string }) {
  const { t } = useTranslation("menus");
  return (
    <nav
      aria-label={t("preview.label")}
      data-slot="owner-preview-bar"
      className="sticky top-[env(safe-area-inset-top)] z-20 flex h-(--owner-preview-bar-height) items-center justify-between gap-3 border-b border-line bg-bg/95 pr-5 pl-2 backdrop-blur"
    >
      <Link
        to="/cabinets/$cabinetId/menu"
        params={{ cabinetId }}
        className="flex min-h-11 min-w-11 items-center gap-2 rounded-pill px-2.5 text-[14px] font-semibold text-amber-hi focus-visible:shadow-focus"
      >
        <span aria-hidden="true" className="text-[19px]/none">
          ‹
        </span>
        {t("preview.back")}
      </Link>
      <span className="font-sc text-[11px] font-semibold uppercase tracking-[0.22em] text-muted">
        {t("preview.label")}
      </span>
    </nav>
  );
}
