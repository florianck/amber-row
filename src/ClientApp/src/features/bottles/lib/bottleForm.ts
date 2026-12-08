import type { Bottle, BottleChanges, NewBottle, SpiritCategory } from "../../../apiClient/generated/data-contracts";
import { formatNumber, parseDecimalNumber, parseWholeNumber } from "../../../i18n/numbers";

export const limits = {
  name: 100,
  producer: 100,
  style: 60,
  region: 60,
  description: 2000,
  tastingNote: 500,
  privateNote: 1000,
  age: 100,
  alcohol: 100,
  volume: 10_000,
  stock: 99,
} as const;

export const bottleFormDefaults = {
  name: "",
  producer: "",
  spiritCategory: null as SpiritCategory | null,
  style: "",
  country: "",
  region: "",
  ageInYears: "",
  alcoholByVolume: "",
  volumeInMillilitres: "",
  description: "",
  nose: "",
  palate: "",
  finish: "",
  privateNote: "",
  stock: "1",
  shownOnMenu: true,
  finished: false,
  cabinetId: "",
};

export type BottleFormValues = typeof bottleFormDefaults;

export const textLimits = {
  producer: limits.producer,
  style: limits.style,
  region: limits.region,
  description: limits.description,
  nose: limits.tastingNote,
  palate: limits.tastingNote,
  finish: limits.tastingNote,
  privateNote: limits.privateNote,
} as const satisfies Partial<Record<keyof BottleFormValues, number>>;

export type LimitedTextField = keyof typeof textLimits;

export function isLimitedText(field: string): field is LimitedTextField {
  return Object.hasOwn(textLimits, field);
}

export function isTooLong(field: LimitedTextField, typed: string) {
  return typed.trim().length > textLimits[field];
}

export function nameProblem(name: string) {
  const trimmed = name.trim();
  if (trimmed === "") {
    return "validation.nameRequired";
  }
  return trimmed.length > limits.name ? "validation.nameTooLong" : undefined;
}

export function spiritCategoryProblem(category: SpiritCategory | null) {
  return category === null ? "validation.spiritCategoryRequired" : undefined;
}

function isWithin(value: number | null, lowest: number, highest: number) {
  return value === null || (Number.isInteger(value) && value >= lowest && value <= highest);
}

export function ageProblem(typed: string) {
  return isWithin(parseWholeNumber(typed), 1, limits.age) ? undefined : "validation.ageInvalid";
}

export function volumeProblem(typed: string) {
  return isWithin(parseWholeNumber(typed), 1, limits.volume) ? undefined : "validation.volumeInvalid";
}

export function stockProblem(typed: string) {
  return isWithin(parseWholeNumber(typed), 1, limits.stock) ? undefined : "validation.stockInvalid";
}

const oneDecimalAtMost = /^\d+(?:[.,]\d)?$/u;

export function alcoholProblem(typed: string) {
  const alcohol = parseDecimalNumber(typed);
  return alcohol === null || (oneDecimalAtMost.test(typed.trim()) && alcohol <= limits.alcohol)
    ? undefined
    : "validation.alcoholInvalid";
}

function text(typed: string): string | null {
  const trimmed = typed.trim();
  return trimmed === "" ? null : trimmed;
}

export function toNewBottle(values: BottleFormValues): NewBottle {
  return {
    name: values.name.trim(),
    producer: text(values.producer),
    spiritCategory: values.spiritCategory,
    style: text(values.style),
    country: text(values.country),
    region: text(values.region),
    ageInYears: parseWholeNumber(values.ageInYears),
    alcoholByVolume: parseDecimalNumber(values.alcoholByVolume),
    volumeInMillilitres: parseWholeNumber(values.volumeInMillilitres),
    privateNote: text(values.privateNote),
    stock: parseWholeNumber(values.stock),
    texts: [
      {
        language: "de",
        description: text(values.description),
        nose: text(values.nose),
        palate: text(values.palate),
        finish: text(values.finish),
      },
    ],
  };
}

function typedNumber(value: number | null): string {
  return value === null ? "" : formatNumber(value);
}

export function bottleFormValues(bottle: Bottle): BottleFormValues {
  const texts = bottle.texts.find((entry) => entry.language === bottle.sourceLanguage);
  return {
    name: bottle.name,
    producer: bottle.producer ?? "",
    spiritCategory: bottle.spiritCategory,
    style: bottle.style ?? "",
    country: bottle.country ?? "",
    region: bottle.region ?? "",
    ageInYears: typedNumber(bottle.ageInYears),
    alcoholByVolume: typedNumber(bottle.alcoholByVolume),
    volumeInMillilitres: typedNumber(bottle.volumeInMillilitres),
    description: texts?.description ?? "",
    nose: texts?.nose ?? "",
    palate: texts?.palate ?? "",
    finish: texts?.finish ?? "",
    privateNote: bottle.privateNote ?? "",
    stock: formatNumber(bottle.stock),
    shownOnMenu: !bottle.offMenu,
    finished: bottle.finished,
    cabinetId: bottle.cabinetId,
  };
}

export function toBottleChanges(values: BottleFormValues): BottleChanges {
  return {
    details: toNewBottle(values),
    offMenu: !values.shownOnMenu,
    finished: values.finished,
    cabinetId: values.cabinetId,
  };
}
