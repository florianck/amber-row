import { useSuspenseQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { cabinetQueries } from "./cabinetQueries";
import { BottomBar } from "./lib/BottomBar";

interface CabinetShellProps {
  cabinetId: string;
  account: ReactNode;
  addBottle: ReactNode;
  children: ReactNode;
}

export function CabinetShell({ cabinetId, account, addBottle, children }: CabinetShellProps) {
  const { t } = useTranslation("cabinets");
  const { data: cabinet } = useSuspenseQuery(cabinetQueries.detail(cabinetId));
  return (
    <div className="flex min-h-dvh flex-col pb-28">
      <header className="flex min-h-12 items-center justify-between gap-4 px-5 pt-3">
        <div className="min-w-0">
          <p className="font-sc text-[11px] font-semibold uppercase tracking-[0.22em] text-muted">
            {t("shell.kicker")}
          </p>
          <h1 className="truncate font-display text-[27px]/[1.1] font-bold">{cabinet.name}</h1>
        </div>
        {account}
      </header>
      {children}
      <BottomBar cabinetId={cabinetId} addBottle={addBottle} />
    </div>
  );
}
