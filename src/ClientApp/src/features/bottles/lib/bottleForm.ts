import type { NewBottle, SpiritCategory } from "../../../apiClient/generated/data-contracts";
import { parseDecimalNumber, parseWholeNumber } from "./numbers";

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
};

export type BottleFormValues = typeof bottleFormDefaults;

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

export function toNewBottle(values: BottleFormValues, photo: string | null): NewBottle {
  return {
    photo,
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
