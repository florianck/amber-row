import { useRef } from "react";
import { useTranslation } from "react-i18next";
import { CabinetActions } from "./CabinetActions";
import { CabinetList } from "./CabinetList";
import type { Cabinet } from "../../../apiClient/generated/data-contracts";
import { Sheet, type SheetActions, SheetContent, SheetTrigger } from "../../../components/sheet";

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
