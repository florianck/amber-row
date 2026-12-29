import { useTranslation } from "react-i18next";
import type { Dram } from "../../../apiClient/generated/data-contracts";
import { SectionHeading } from "../../../components/ornament";
import { positionHint } from "../positionHint";
import { DramRow } from "./DramRow";
import { arrivalTurn } from "./arrivalTurn";

export function LineUp({ drams }: { drams: Dram[] }) {
  const { t } = useTranslation("tastings");
  return (
    <section aria-labelledby="line-up-heading" className="mt-8">
      <SectionHeading id="line-up-heading">{t("tasting.lineUp")}</SectionHeading>
      <ol className="mt-1">
        {drams.map((dram, index) => {
          const hint = positionHint(drams, index);
          return (
            <DramRow
              key={dram.id}
              dram={dram}
              number={index + 1}
              hint={hint && t(hint)}
              style={arrivalTurn(3 + index)}
            />
          );
        })}
      </ol>
    </section>
  );
}
