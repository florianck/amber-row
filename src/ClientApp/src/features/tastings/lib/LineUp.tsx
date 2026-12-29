import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import type { Dram } from "../../../apiClient/generated/data-contracts";
import { SectionHeading } from "../../../components/ornament";
import { positionHint } from "../positionHint";
import { DramRow } from "./DramRow";
import { arrivalTurn } from "./arrivalTurn";

interface LineUpProps {
  drams: Dram[];
  swappableIn: string | undefined;
}

function SwapLink({ tastingId, name }: { tastingId: string; name: string }) {
  const { t } = useTranslation("tastings");
  return (
    <Link
      to="/tastings/$tastingId/line-up"
      params={{ tastingId }}
      aria-label={t("lineUp.swapLabel", { name })}
      className="inline-flex min-h-11 items-center rounded-field text-[13.5px] font-semibold text-amber-hi underline underline-offset-4 focus-visible:shadow-focus"
    >
      {t("tasting.swapGone")}
    </Link>
  );
}

export function LineUp({ drams, swappableIn }: LineUpProps) {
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
              goneAction={swappableIn === undefined ? null : <SwapLink tastingId={swappableIn} name={dram.name} />}
            />
          );
        })}
      </ol>
    </section>
  );
}
