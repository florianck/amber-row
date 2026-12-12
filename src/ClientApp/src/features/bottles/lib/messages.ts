import { AppError, type ProblemMessageOf, problemMessageFrom } from "../../../apiClient/appError";
import type { BottleFormValues } from "./bottleForm";

const problemMessages = {
  "bottles.name-required": "validation.nameRequired",
  "bottles.name-too-long": "validation.nameTooLong",
  "bottles.spirit-category-required": "validation.spiritCategoryRequired",
  "bottles.country-unknown": "validation.countryUnknown",
  "bottles.age-invalid": "validation.ageInvalid",
  "bottles.alcohol-invalid": "validation.alcoholInvalid",
  "bottles.volume-invalid": "validation.volumeInvalid",
  "bottles.stock-invalid": "validation.stockInvalid",
  "bottles.next-bottle-left": "validation.nextBottleLeft",
  "bottles.no-next-bottle": "validation.noNextBottle",
  "bottles.text-too-long": "validation.textTooLong",
  "bottles.cabinet-not-found": "validation.cabinetNotFound",
  "bottles.not-found": "validation.bottleNotFound",
  "bottles.too-many-photos": "photo.tooMany",
  "photos.unsupported-format": "photo.unsupportedFormat",
  "photos.too-large": "photo.tooLarge",
  "photos.key-invalid": "photo.keyInvalid",
  "photos.not-found": "photo.keyInvalid",
  "photos.key-reused": "photo.keyReused",
} as const;

export type ProblemMessage = ProblemMessageOf<typeof problemMessages>;

// Vercel refuses a request body over 4.5 MB itself, before the API can name the problem.
const payloadTooLarge = 413;

export function problemMessage(error: unknown): ProblemMessage {
  if (error instanceof AppError && error.status === payloadTooLarge) {
    return problemMessages["photos.too-large"];
  }
  return problemMessageFrom(problemMessages, error);
}

const problemFields = {
  "bottles.name-required": "name",
  "bottles.name-too-long": "name",
  "bottles.producer-too-long": "producer",
  "bottles.style-too-long": "style",
  "bottles.region-too-long": "region",
  "bottles.age-invalid": "ageInYears",
  "bottles.alcohol-invalid": "alcoholByVolume",
  "bottles.volume-invalid": "volumeInMillilitres",
  "bottles.note-too-long": "privateNote",
  "bottles.stock-invalid": "stock",
  "bottles.next-bottle-left": "stock",
} as const satisfies Readonly<Record<string, keyof BottleFormValues>>;

export type ProblemField = (typeof problemFields)[keyof typeof problemFields];

export function problemField(error: unknown): ProblemField | undefined {
  const code = error instanceof AppError ? error.code : undefined;
  return Object.entries(problemFields).find(([known]) => known === code)?.[1];
}
