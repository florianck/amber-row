import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { previewSearch } from "./ownerPreview";

export function BackToMenu({ cabinetId, preview }: { cabinetId: string; preview: boolean }) {
  const { t } = useTranslation("menus");
  return (
    <Link
      to="/menu/$cabinetId"
      params={{ cabinetId }}
      search={previewSearch(preview)}
      aria-label={t("guest.back")}
      className="flex size-10 items-center justify-center rounded-full bg-black/45 text-[17px] focus-visible:shadow-focus"
    >
      <span aria-hidden="true">‹</span>
    </Link>
  );
}
