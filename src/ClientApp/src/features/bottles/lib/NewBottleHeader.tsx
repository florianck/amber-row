import { useSuspenseQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { cabinetQueries } from "../../cabinets/cabinetQueries";
import { FormHeader } from "./FormHeader";

export function NewBottleHeader({ cabinetId }: { cabinetId: string }) {
  const { t } = useTranslation("bottles");
  const { data: cabinet } = useSuspenseQuery(cabinetQueries.detail(cabinetId));
  return (
    <FormHeader
      heading={t("form.heading")}
      subheading={t("form.inCabinet", { cabinet: cabinet.name })}
      close={
        <Link
          to="/cabinets/$cabinetId"
          params={{ cabinetId }}
          aria-label={t("form.close")}
          className="flex size-10 items-center justify-center rounded-full border border-line bg-surface text-[17px] focus-visible:shadow-focus"
        >
          <span aria-hidden="true">✕</span>
        </Link>
      }
    />
  );
}
