import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { FormHeader, closeLinkClass } from "./FormHeader";

export function EditBottleHeader({ bottleId, bottleName }: { bottleId: string; bottleName: string }) {
  const { t } = useTranslation("bottles");
  return (
    <FormHeader
      heading={t("edit.heading")}
      subheading={bottleName}
      close={
        <Link to="/bottles/$bottleId" params={{ bottleId }} aria-label={t("edit.close")} className={closeLinkClass}>
          <span aria-hidden="true">✕</span>
        </Link>
      }
    />
  );
}
