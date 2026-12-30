import { useTranslation } from "react-i18next";
import type { Dram } from "../../../apiClient/generated/data-contracts";
import { type Fact, FactList } from "../../../components/facts";
import { countryName } from "../../../i18n/countries";
import { formatNumber } from "../../../i18n/numbers";

function useFacts({ ageInYears, alcoholByVolume, country, region }: Dram): Fact[] {
  const { t } = useTranslation("bottles");
  const origin = country === null ? region : countryName(country);
  const facts: (Fact | null)[] = [
    ageInYears === null ? null : { key: "age", value: t("page.ageValue", { count: ageInYears }), label: t("page.age") },
    alcoholByVolume === null
      ? null
      : { key: "alcohol", value: `${formatNumber(alcoholByVolume)} %`, label: t("page.alcohol") },
    origin === null
      ? null
      : { key: "origin", value: origin, label: country !== null && region !== null ? region : t("page.origin") },
  ];
  return facts.filter((fact) => fact !== null);
}

export function GuideFacts({ dram }: { dram: Dram }) {
  return <FactList facts={useFacts(dram)} />;
}
