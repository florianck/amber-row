import { useSuspenseQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { statusQueries } from "./statusQueries";

export function BuildStatus() {
  const { t } = useTranslation("status");
  const { data: status } = useSuspenseQuery(statusQueries.current());
  return (
    <dl className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-[11px] text-faint">
      <div className="flex gap-1.5">
        <dt>{t("version")}</dt>
        <dd>{status.version}</dd>
      </div>
      <div className="flex gap-1.5">
        <dt>{t("schema")}</dt>
        <dd>{status.schema}</dd>
      </div>
    </dl>
  );
}
