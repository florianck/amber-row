import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";

const tab = "flex flex-col items-center gap-0.75 text-[11.5px] font-semibold text-muted focus-visible:shadow-focus";
const activeTab = { className: "text-amber-hi" };

export function BottomBar({ cabinetId, addBottle }: { cabinetId: string; addBottle: ReactNode }) {
  const { t } = useTranslation("cabinets");
  return (
    <nav
      aria-label={t("shell.navigation")}
      className="fixed inset-x-0 bottom-0 mx-auto grid h-23 max-w-md grid-cols-[1fr_84px_1fr] items-center bg-linear-to-b from-bg/0 via-bg via-22% to-bg px-6.5 pt-2.5 pb-7.5"
    >
      <Link
        to="/cabinets/$cabinetId"
        params={{ cabinetId }}
        activeOptions={{ exact: true }}
        activeProps={activeTab}
        className={tab}
      >
        <span aria-hidden="true" className="text-xl/none">
          ▤
        </span>
        {t("shell.bottles")}
      </Link>
      {addBottle}
      <Link to="/cabinets/$cabinetId/menu" params={{ cabinetId }} activeProps={activeTab} className={tab}>
        <span aria-hidden="true" className="text-xl/none">
          ▦
        </span>
        {t("shell.menu")}
      </Link>
    </nav>
  );
}
