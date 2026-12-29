import { useSuspenseQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { CabinetNotFound } from "./CabinetNotFound";
import { cabinetQueries } from "./cabinetQueries";
import { BottomBar } from "./lib/BottomBar";
import { CabinetSwitcher } from "./lib/CabinetSwitcher";

interface CabinetShellProps {
  cabinetId: string;
  account: ReactNode;
  addBottle: ReactNode;
  children: ReactNode;
}

export function CabinetShell({ cabinetId, account, addBottle, children }: CabinetShellProps) {
  const { t } = useTranslation("cabinets");
  const { data: cabinet } = useSuspenseQuery(cabinetQueries.detail(cabinetId));
  if (cabinet === null) {
    return <CabinetNotFound />;
  }
  return (
    <div className="flex min-h-dvh flex-col pb-[calc(7rem+env(safe-area-inset-bottom))]">
      <header className="flex min-h-12 items-center justify-between gap-4 px-5 pt-3">
        <div className="min-w-0">
          <p className="font-sc text-[11px] font-semibold uppercase tracking-[0.22em] text-muted">
            {t("shell.kicker")}
          </p>
          <CabinetSwitcher current={cabinet} />
        </div>
        {account}
      </header>
      {children}
      <BottomBar cabinetId={cabinetId} addBottle={addBottle} />
    </div>
  );
}
