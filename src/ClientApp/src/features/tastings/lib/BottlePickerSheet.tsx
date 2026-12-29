import { type RefObject, useId, useRef } from "react";
import { useTranslation } from "react-i18next";
import type { Tasting } from "../../../apiClient/generated/data-contracts";
import { Button } from "../../../components/button";
import { createSheetHandle, Sheet, SheetContent, SheetTrigger } from "../../../components/sheet";
import type { DraftDram } from "../lineUpDraft";
import { edit } from "../lineUpEditing";
import { BottlePicker } from "./BottlePicker";
import { mostDrams } from "./WhiskyChoice";

interface Picking {
  dramId: string | null;
  place: number;
}

const picking = createSheetHandle<Picking>();

export function SwapButton({ dramId, place, name }: { dramId: string; place: number; name: string }) {
  const { t } = useTranslation("tastings");
  return (
    <SheetTrigger
      handle={picking}
      payload={{ dramId, place }}
      aria-label={t("lineUp.swapLabel", { name })}
      render={<Button type="button" variant="secondary" size="sm" className="scroll-mb-40 px-3" />}
    >
      {t("lineUp.swap")}
    </SheetTrigger>
  );
}

export function AddDramButton({ drams }: { drams: number }) {
  const { t } = useTranslation("tastings");
  const maximumId = useId();
  const full = drams >= mostDrams;
  return (
    <>
      <SheetTrigger
        handle={picking}
        payload={{ dramId: null, place: drams }}
        disabled={full}
        aria-describedby={full ? maximumId : undefined}
        render={<Button type="button" variant="ghost" className="mt-3 w-full scroll-mb-40" />}
      >
        {t("lineUp.add")}
      </SheetTrigger>
      {full ? (
        <p id={maximumId} className="mt-3 text-center text-[12.5px] text-muted">
          {t("lineUp.maximum")}
        </p>
      ) : null}
    </>
  );
}

interface BottlePickerSheetProps {
  tasting: Tasting;
  drams: DraftDram[];
  list: RefObject<HTMLOListElement | null>;
}

export function BottlePickerSheet({ tasting, drams, list }: BottlePickerSheetProps) {
  const { t } = useTranslation("tastings");
  const chosenPlace = useRef<number | null>(null);
  // Without a choice the sheet hands the focus back to the button that opened it. For an element it
  // would focus the first button inside, so the chosen card takes the focus itself.
  const returnFocus = () => {
    const card = chosenPlace.current === null ? undefined : list.current?.children[chosenPlace.current];
    chosenPlace.current = null;
    if (!(card instanceof HTMLElement)) {
      return true;
    }
    queueMicrotask(() => {
      card.focus();
      card.scrollIntoView({ block: "nearest" });
    });
    return false;
  };
  return (
    <Sheet handle={picking}>
      {({ payload }) => (
        <SheetContent title={t("picker.heading")} description={t("picker.explanation")} finalFocus={returnFocus}>
          <BottlePicker
            cabinetId={tasting.cabinetId}
            drams={drams}
            onChoose={(bottle) => {
              if (payload === undefined) {
                return;
              }
              const { dramId, place } = payload;
              chosenPlace.current = place;
              edit(tasting, dramId === null ? { type: "added", bottle } : { type: "swapped", id: dramId, bottle });
              picking.close();
            }}
          />
        </SheetContent>
      )}
    </Sheet>
  );
}
