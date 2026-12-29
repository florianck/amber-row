import { useSuspenseQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { cabinetQueries } from "../../cabinets/cabinetQueries";
import { IconLink } from "../../../components/icon-link";
import { FormHeader } from "./FormHeader";

export function NewBottleHeader({ cabinetId }: { cabinetId: string }) {
  const { t } = useTranslation("bottles");
  const { data: cabinet } = useSuspenseQuery(cabinetQueries.detail(cabinetId));
  return (
    <FormHeader
      heading={t("form.heading")}
      subheading={cabinet === null ? "" : t("form.inCabinet", { cabinet: cabinet.name })}
      close={
        <IconLink render={<Link to="/cabinets/$cabinetId" params={{ cabinetId }} aria-label={t("form.close")} />}>
          ✕
        </IconLink>
      }
    />
  );
}
