import { AppError } from "../../../apiClient/appError";

const problemMessages = {
  "bottles.name-required": "validation.nameRequired",
  "bottles.name-too-long": "validation.nameTooLong",
  "bottles.spirit-category-required": "validation.spiritCategoryRequired",
  "bottles.producer-too-long": "validation.producerTooLong",
  "bottles.style-too-long": "validation.styleTooLong",
  "bottles.country-unknown": "validation.countryUnknown",
  "bottles.region-too-long": "validation.regionTooLong",
  "bottles.age-invalid": "validation.ageInvalid",
  "bottles.alcohol-invalid": "validation.alcoholInvalid",
  "bottles.volume-invalid": "validation.volumeInvalid",
  "bottles.note-too-long": "validation.textTooLong",
  "bottles.text-too-long": "validation.textTooLong",
  "bottles.cabinet-not-found": "validation.cabinetNotFound",
  "bottles.not-found": "validation.bottleNotFound",
  "photos.unsupported-format": "photo.unsupportedFormat",
  "photos.too-large": "photo.tooLarge",
  "photos.key-invalid": "photo.keyInvalid",
} as const;

export type ProblemMessage = (typeof problemMessages)[keyof typeof problemMessages] | "errors.unexpected";

function isKnownProblem(code: string | undefined): code is keyof typeof problemMessages {
  return code !== undefined && Object.hasOwn(problemMessages, code);
}

// Vercel refuses a request body over 4.5 MB itself, before the API can name the problem.
const payloadTooLarge = 413;

export function problemMessage(error: unknown): ProblemMessage {
  if (error instanceof AppError && error.status === payloadTooLarge) {
    return problemMessages["photos.too-large"];
  }
  const code = error instanceof AppError ? error.code : undefined;
  return isKnownProblem(code) ? problemMessages[code] : "errors.unexpected";
}
