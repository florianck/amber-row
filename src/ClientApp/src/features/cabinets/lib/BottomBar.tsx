import { useQueryClient } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { askAgain } from "../../../state/freshness";
import { bottleQueries } from "../../bottles/bottleQueries";
import { menuQueries } from "../../menus/menuQueries";

const activeTab = { className: "text-amber-hi" };

export function BottomBar({ cabinetId, addBottle }: { cabinetId: string; addBottle: ReactNode }) {
  const { t } = useTranslation("cabinets");
  const queryClient = useQueryClient();
  return (
    <nav
      aria-label={t("shell.navigation")}
      className="fixed inset-x-0 bottom-0 mx-auto grid min-h-23 max-w-md grid-cols-[1fr_84px_1fr] items-center bg-linear-to-b from-bg/0 via-bg via-22% to-bg pt-2.5 pr-[max(1.625rem,env(safe-area-inset-right))] pb-[max(1.875rem,calc(env(safe-area-inset-bottom)+0.5rem))] pl-[max(1.625rem,env(safe-area-inset-left))]"
    >
      <Link
        to="/cabinets/$cabinetId"
        params={{ cabinetId }}
        activeOptions={{ exact: true }}
        onClick={() => {
          askAgain(queryClient, bottleQueries.list(cabinetId));
        }}
        activeProps={activeTab}
        className="flex min-h-11 flex-col items-center justify-center gap-0.75 text-[11.5px] font-semibold text-muted focus-visible:shadow-focus"
      >
        <span aria-hidden="true" className="text-xl/none">
          ▤
        </span>
        {t("shell.bottles")}
      </Link>
      {addBottle}
      <Link
        to="/cabinets/$cabinetId/menu"
        params={{ cabinetId }}
        onClick={() => {
          askAgain(queryClient, menuQueries.detail(cabinetId));
        }}
        activeProps={activeTab}
        className="flex min-h-11 flex-col items-center justify-center gap-0.75 text-[11.5px] font-semibold text-muted focus-visible:shadow-focus"
      >
        <span aria-hidden="true" className="text-xl/none">
          ▦
        </span>
        {t("shell.menu")}
      </Link>
    </nav>
  );
}
