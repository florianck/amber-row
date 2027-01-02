import type { TFunction } from "i18next";
import type { Bottle, BottleProof, ProvableField } from "../../../apiClient/generated/data-contracts";
import { countryName } from "../../../i18n/countries";
import { formatNumber } from "../../../i18n/numbers";

export interface ListedValue {
  field: ProvableField;
  value: string;
  proof: BottleProof | undefined;
}

function valuesOf(bottle: Bottle, t: TFunction<"bottles">): [ProvableField, string | null][] {
  const texts = bottle.texts.find((entry) => entry.language === bottle.sourceLanguage);
  const { country, ageInYears, alcoholByVolume, volumeInMillilitres } = bottle;
  return [
    ["name", bottle.name],
    ["producer", bottle.producer],
    ["spirit-category", t(`spiritCategory.${bottle.spiritCategory}`)],
    ["style", bottle.style],
    ["country", country === null ? null : countryName(country)],
    ["region", bottle.region],
    ["age-in-years", ageInYears === null ? null : t("list.age", { count: ageInYears })],
    ["alcohol-by-volume", alcoholByVolume === null ? null : `${formatNumber(alcoholByVolume)} %`],
    ["volume-in-millilitres", volumeInMillilitres === null ? null : `${formatNumber(volumeInMillilitres)} ml`],
    ["description", texts?.description ?? null],
    ["nose", texts?.nose ?? null],
    ["palate", texts?.palate ?? null],
    ["finish", texts?.finish ?? null],
  ];
}

export function listedValues(bottle: Bottle, proofs: BottleProof[], t: TFunction<"bottles">): ListedValue[] {
  return valuesOf(bottle, t).flatMap(([field, shown]) => {
    const proof = proofs.find((entry) => entry.field === field);
    const value = shown ?? (proof?.noAgeStatement === true ? t("sources.noAgeStatement") : null);
    return value === null ? [] : [{ field, value, proof }];
  });
}
