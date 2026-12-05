import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { IconLink } from "../../../components/icon-link";
import { FormHeader } from "./FormHeader";

export function EditBottleHeader({ bottleId, bottleName }: { bottleId: string; bottleName: string }) {
  const { t } = useTranslation("bottles");
  return (
    <FormHeader
      heading={t("edit.heading")}
      subheading={bottleName}
      close={
        <IconLink render={<Link to="/bottles/$bottleId" params={{ bottleId }} aria-label={t("edit.close")} />}>
          ✕
        </IconLink>
      }
    />
  );
}
