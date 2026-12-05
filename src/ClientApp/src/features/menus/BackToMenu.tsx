import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { buttonVariants } from "../../components/button";
import { cn } from "../../components/cn";
import { previewSearch } from "./ownerPreview";

export function BackToMenu({ cabinetId, preview }: { cabinetId: string; preview: boolean }) {
  const { t } = useTranslation("menus");
  return (
    <Link
      to="/menu/$cabinetId"
      params={{ cabinetId }}
      search={previewSearch(preview)}
      aria-label={t("guest.back")}
      className={cn(buttonVariants({ variant: "overlay", size: "icon" }), "focus-visible:shadow-focus")}
    >
      <span aria-hidden="true">‹</span>
    </Link>
  );
}
