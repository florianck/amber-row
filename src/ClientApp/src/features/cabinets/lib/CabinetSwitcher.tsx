import { useSuspenseQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { type ReactNode, useRef } from "react";
import { useTranslation } from "react-i18next";
import type { Cabinet } from "../../../apiClient/generated/data-contracts";
import { cn } from "../../../components/cn";
import { ActionNeedingConnection, useConnection } from "../../../components/connection";
import { Sheet, type SheetActions, SheetContent, SheetTrigger } from "../../../components/sheet";
import { cabinetQueries } from "../cabinetQueries";

const option =
  "mt-2 flex items-center gap-3.5 rounded-field bg-raised p-3.5 text-[15.5px] font-semibold focus-visible:shadow-focus";

function OptionIcon({ children }: { children: ReactNode }) {
  return (
    <span
      aria-hidden="true"
      className="flex size-10.5 shrink-0 items-center justify-center rounded-xl bg-bg text-[19px] text-amber-hi"
    >
      {children}
    </span>
  );
}

interface SwitcherPartProps {
  current: Cabinet;
  close: () => void;
}

function CabinetList({ current, close }: SwitcherPartProps) {
  const { t } = useTranslation("cabinets");
  const { data: cabinets } = useSuspenseQuery(cabinetQueries.list());
  return (
    <ul aria-label={t("switcher.cabinets")}>
      {cabinets.map((cabinet) => (
        <li key={cabinet.id}>
          <Link
            to="/cabinets/$cabinetId"
            params={{ cabinetId: cabinet.id }}
            onClick={close}
            className={option}
            activeProps={{ className: "outline outline-amber" }}
          >
            <OptionIcon>▤</OptionIcon>
            <span className="min-w-0 truncate">{cabinet.name}</span>
            {cabinet.id === current.id ? (
              <span aria-hidden="true" className="ml-auto text-lg text-amber-hi">
                ✓
              </span>
            ) : null}
          </Link>
        </li>
      ))}
    </ul>
  );
}

function CabinetActions({ current, close }: SwitcherPartProps) {
  const { t } = useTranslation("cabinets");
  const connection = useConnection();
  return (
    <>
      <Link to="/cabinets/$cabinetId/settings" params={{ cabinetId: current.id }} onClick={close} className={option}>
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

export function CabinetSwitcher({ current }: { current: Cabinet }) {
  const { t } = useTranslation("cabinets");
  const sheet = useRef<SheetActions>(null);
  const close = () => sheet.current?.close();
  return (
    <Sheet actionsRef={sheet}>
      <h1 className="min-w-0">
        <SheetTrigger className="flex min-h-11 max-w-full items-center gap-2 rounded-field text-left font-display text-[27px]/[1.1] font-bold focus-visible:shadow-focus">
          <span className="truncate">{current.name}</span>
          <span aria-hidden="true" className="font-sans text-sm font-normal text-amber">
            ▾
          </span>
        </SheetTrigger>
      </h1>
      <SheetContent title={t("switcher.heading")} description={t("switcher.explanation")}>
        <CabinetList current={current} close={close} />
        <CabinetActions current={current} close={close} />
      </SheetContent>
    </Sheet>
  );
}
