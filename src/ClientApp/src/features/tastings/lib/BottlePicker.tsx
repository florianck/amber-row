import { useTranslation } from "react-i18next";
import type { ListedBottle } from "../../../apiClient/generated/data-contracts";
import { Button } from "../../../components/button";
import { useConnection } from "../../../components/connection";
import { FormProblem } from "../../../components/form";
import { SheetClose } from "../../../components/sheet";
import type { ChosenBottle, DraftDram } from "../lineUpDraft";
import { useOfferedWhiskies } from "./useOfferedWhiskies";
import { useWhiskyFacts } from "./useWhiskyFacts";
import { whiskySummary } from "./whiskySummary";

interface BottlePickerProps {
  cabinetId: string;
  drams: DraftDram[];
  onChoose: (bottle: ChosenBottle) => void;
}

function chosen({ id, name, style, ageInYears, alcoholByVolume, photoUrl }: ListedBottle): ChosenBottle {
  return { bottleId: id, name, style, ageInYears, alcoholByVolume, photoUrl };
}

function Offered({ whiskies, onChoose }: { whiskies: ListedBottle[]; onChoose: BottlePickerProps["onChoose"] }) {
  const { t } = useTranslation("tastings");
  const factsOf = useWhiskyFacts();
  if (whiskies.length === 0) {
    return <p className="py-4 text-center text-[15px]/normal text-muted">{t("picker.empty")}</p>;
  }
  return (
    <ul>
      {whiskies.map((whisky) => (
        <li key={whisky.id} className="border-line/60 not-first:border-t">
          <button
            type="button"
            className="flex min-h-11 w-full scroll-mb-24 cursor-pointer items-center gap-3 rounded-field py-2 text-left focus-visible:shadow-focus"
            onClick={() => {
              onChoose(chosen(whisky));
            }}
          >
            {whiskySummary(whisky, t("picker.offMenu"), factsOf)}
          </button>
        </li>
      ))}
    </ul>
  );
}

export function BottlePicker({ cabinetId, drams, onChoose }: BottlePickerProps) {
  const { t } = useTranslation("tastings");
  const connection = useConnection();
  const { whiskies, failed } = useOfferedWhiskies(cabinetId, drams);
  return (
    <>
      {whiskies === undefined ? connection.hint : <Offered whiskies={whiskies} onChoose={onChoose} />}
      {failed ? <FormProblem>{t("errors.unexpected")}</FormProblem> : null}
      <div className="sticky -bottom-(--sheet-bottom) -mb-(--sheet-bottom) bg-surface pt-2 pb-(--sheet-bottom)">
        <SheetClose render={<Button type="button" variant="secondary" className="w-full" />}>
          {t("picker.cancel")}
        </SheetClose>
      </div>
    </>
  );
}
