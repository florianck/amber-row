import { useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { cn } from "../../../components/cn";
import { ActionNeedingConnection, useConnection } from "../../../components/connection";
import { askAgain } from "../../../state/freshness";
import { cabinetQueries } from "../cabinetQueries";
import { OptionIcon, option, type SwitcherPartProps } from "./CabinetList";

export function CabinetActions({ current, close }: SwitcherPartProps) {
  const { t } = useTranslation("cabinets");
  const connection = useConnection();
  const queryClient = useQueryClient();
  return (
    <>
      <Link
        to="/cabinets/$cabinetId/settings"
        params={{ cabinetId: current.id }}
        onClick={() => {
          askAgain(queryClient, cabinetQueries.members(current.id));
          close();
        }}
        className={option}
      >
        <OptionIcon>⚙</OptionIcon>
        <span className="min-w-0 truncate">{t("switcher.settingsOf", { name: current.name })}</span>
      </Link>
      {connection.offline ? (
        <ActionNeedingConnection
          describedBy={connection.describedBy}
          className="mt-2 flex items-center gap-3.5 rounded-field border border-dashed border-brass p-3.5 text-[15.5px] font-semibold"
        >
          <OptionIcon>＋</OptionIcon>
          {t("switcher.newCabinet")}
        </ActionNeedingConnection>
      ) : (
        <Link
          to="/cabinets/new"
          onClick={close}
          className={cn(option, "border border-dashed border-brass bg-transparent")}
        >
          <OptionIcon>＋</OptionIcon>
          {t("switcher.newCabinet")}
        </Link>
      )}
      {connection.hint}
    </>
  );
}
