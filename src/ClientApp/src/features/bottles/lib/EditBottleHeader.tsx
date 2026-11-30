import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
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
          className="flex size-10 items-center justify-center rounded-full border border-line bg-surface text-[17px] focus-visible:shadow-focus"
        >
          <span aria-hidden="true">✕</span>
        </Link>
      }
    />
  );
}
