import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { FormHeader, closeLinkClass } from "./FormHeader";

export function NewBottleHeader({ cabinetId, cabinetName }: { cabinetId: string; cabinetName: string }) {
  const { t } = useTranslation("bottles");
  return (
    <FormHeader
      heading={t("form.heading")}
      subheading={t("form.inCabinet", { cabinet: cabinetName })}
      close={
        <Link to="/cabinets/$cabinetId" params={{ cabinetId }} aria-label={t("form.close")} className={closeLinkClass}>
          <span aria-hidden="true">✕</span>
        </Link>
      }
    />
  );
}
