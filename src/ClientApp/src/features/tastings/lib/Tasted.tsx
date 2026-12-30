import { useTranslation } from "react-i18next";
import type { Tasting } from "../../../apiClient/generated/data-contracts";
import { SectionHeading } from "../../../components/ornament";
import { DramRow } from "./DramRow";

export function Tasted({ tasting: { drams, thread, tasters } }: { tasting: Tasting }) {
  const { t } = useTranslation("tastings");
  const caption = [
    t("list.drams", { count: drams.length }),
    t("tasting.tasters", { count: tasters }),
    t("tasting.pour"),
  ];
  return (
    <section aria-labelledby="tasted-heading" className="mt-8">
      <SectionHeading id="tasted-heading">{t("past.lineUp")}</SectionHeading>
      <ol className="mt-1">
        {drams.map((dram, index) => (
          <DramRow key={dram.id} dram={dram} number={index + 1} hint={undefined} past={dram} />
        ))}
      </ol>
      {thread === null ? null : (
        <p className="mt-5 text-center font-display text-[17px]/[1.55] text-balance text-[#ebe1d1] italic">{thread}</p>
      )}
      <p className="mt-3 text-center text-[13.5px] text-muted">{caption.join(" · ")}</p>
    </section>
  );
}
