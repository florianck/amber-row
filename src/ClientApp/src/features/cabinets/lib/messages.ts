import { type ProblemMessageOf, problemMessageFrom } from "../../../apiClient/appError";

const problemMessages = {
  "cabinets.name-required": "validation.nameRequired",
  "cabinets.name-too-long": "validation.nameTooLong",
  "cabinets.not-found": "errors.notFound",
  "cabinets.last-member": "errors.lastMember",
} as const;

export type ProblemMessage = ProblemMessageOf<typeof problemMessages>;

export function problemMessage(error: unknown): ProblemMessage {
  return problemMessageFrom(problemMessages, error);
}

export const maximumNameLength = 40;

export function nameProblem(name: string) {
  if (name.trim() === "") {
    return "validation.nameRequired";
  }
  return name.trim().length > maximumNameLength ? "validation.nameTooLong" : undefined;
}
