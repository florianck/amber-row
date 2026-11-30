import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";

export function BackToMenu({ cabinetId }: { cabinetId: string }) {
  const { t } = useTranslation("menus");
  return (
    <Link
      to="/menu/$cabinetId"
      params={{ cabinetId }}
      aria-label={t("guest.back")}
      className="flex size-10 items-center justify-center rounded-full bg-black/45 text-[17px] focus-visible:shadow-focus"
    >
      <span aria-hidden="true">‹</span>
    </Link>
  );
}
