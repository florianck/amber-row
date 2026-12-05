import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { buttonVariants } from "../../../components/button";
import { cn } from "../../../components/cn";
import { FormHeader } from "./FormHeader";

export function EditBottleHeader({ bottleId, bottleName }: { bottleId: string; bottleName: string }) {
  const { t } = useTranslation("bottles");
  return (
    <FormHeader
      heading={t("edit.heading")}
      subheading={bottleName}
      close={
        <Link
          to="/bottles/$bottleId"
          params={{ bottleId }}
          aria-label={t("edit.close")}
          className={cn(buttonVariants({ variant: "secondary", size: "icon" }), "focus-visible:shadow-focus")}
        >
          <span aria-hidden="true">✕</span>
        </Link>
      }
    />
  );
}
