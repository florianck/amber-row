import { useTranslation } from "react-i18next";
import type { Dram } from "../../../apiClient/generated/data-contracts";
import { useAppForm } from "../../../components/form";
import { FavouriteBar } from "./FavouriteBar";
import { FavouriteCard } from "./FavouriteCard";
import type { Completion } from "./useCompletion";

export function FavouriteChoice({ drams, completion }: { drams: Dram[]; completion: Completion }) {
  const { t } = useTranslation("tastings");
  const form = useAppForm({ defaultValues: { favourite: "" } });
  return (
    <form.Subscribe selector={(state) => state.values.favourite}>
      {(favourite) => {
        const chosen = drams.some((dram) => dram.id === favourite) ? favourite : null;
        return (
          <>
            <fieldset className="mt-6 flex min-w-0 flex-col gap-2.5 pb-2">
              <legend className="sr-only">{t("favourite.heading")}</legend>
              {drams.map((dram, index) => (
                <FavouriteCard
                  key={dram.id}
                  dram={dram}
                  number={index + 1}
                  chosen={dram.id === chosen}
                  onChoose={() => {
                    form.setFieldValue("favourite", dram.id);
                  }}
                />
              ))}
            </fieldset>
            <FavouriteBar completion={completion} chosen={chosen} />
          </>
        );
      }}
    </form.Subscribe>
  );
}
