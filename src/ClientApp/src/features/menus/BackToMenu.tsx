import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { IconLink } from "../../components/icon-link";
import { previewSearch } from "./ownerPreview";

export function BackToMenu({ cabinetId, preview }: { cabinetId: string; preview: boolean }) {
  const { t } = useTranslation("menus");
  return (
    <IconLink
      overImage
      render={
        <Link
          to="/menu/$cabinetId"
          params={{ cabinetId }}
          search={previewSearch(preview)}
          aria-label={t("guest.back")}
        />
      }
    >
      ‹
    </IconLink>
  );
}
