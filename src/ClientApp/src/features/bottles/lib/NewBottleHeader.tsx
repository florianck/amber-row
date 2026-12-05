import { useSuspenseQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { cabinetQueries } from "../../cabinets/cabinetQueries";
import { buttonVariants } from "../../../components/button";
import { cn } from "../../../components/cn";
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
          className={cn(buttonVariants({ variant: "secondary", size: "icon" }), "focus-visible:shadow-focus")}
        >
          <span aria-hidden="true">✕</span>
        </Link>
      }
    />
  );
}
