import { useTranslation } from "react-i18next";
import type { Dram } from "../../../apiClient/generated/data-contracts";
import { formatNumber } from "../../../i18n/numbers";

type Whisky = Pick<Dram, "style" | "ageInYears" | "alcoholByVolume">;

export function useWhiskyFacts() {
  const { t } = useTranslation("bottles");
  return ({ style, ageInYears, alcoholByVolume }: Whisky): string | undefined => {
    const facts = [
      style,
      ageInYears === null ? null : t("list.age", { count: ageInYears }),
      alcoholByVolume === null ? null : `${formatNumber(alcoholByVolume)} %`,
    ].filter((fact) => fact !== null);
    return facts.length === 0 ? undefined : facts.join(" · ");
  };
}
