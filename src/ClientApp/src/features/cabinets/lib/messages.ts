import { AppError } from "../../../apiClient/appError";

const problemMessages = {
  "cabinets.name-required": "validation.nameRequired",
  "cabinets.name-too-long": "validation.nameTooLong",
  "cabinets.not-found": "errors.notFound",
} as const;

export type ProblemMessage = (typeof problemMessages)[keyof typeof problemMessages] | "errors.unexpected";

function isKnownProblem(code: string | undefined): code is keyof typeof problemMessages {
  return code !== undefined && Object.hasOwn(problemMessages, code);
}

export function problemMessage(error: unknown): ProblemMessage {
  const code = error instanceof AppError ? error.code : undefined;
  return isKnownProblem(code) ? problemMessages[code] : "errors.unexpected";
}

export const maximumNameLength = 40;

export function nameProblem(name: string) {
  if (name.trim() === "") {
    return "validation.nameRequired";
  }
  return name.trim().length > maximumNameLength ? "validation.nameTooLong" : undefined;
}
