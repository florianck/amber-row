import type { ParseKeys, TFunction } from "i18next";
import { AppError } from "../../../apiClient/appError";

const problemMessages = {
  "auth.bootstrap-code-wrong": "errors.bootstrapCodeWrong",
  "auth.bootstrap-closed": "errors.bootstrapClosed",
  "auth.username-invalid": "errors.usernameInvalid",
  "auth.password-too-short": "errors.passwordTooShort",
  "auth.credentials-wrong": "errors.credentialsWrong",
  "auth.username-taken": "errors.usernameTaken",
  "auth.invitation-expired": "errors.invitationExpired",
  "auth.invitation-withdrawn": "errors.invitationWithdrawn",
  "auth.invitation-used": "errors.invitationUsed",
  "auth.invitation-unknown": "errors.invitationUnknown",
  "auth.invitation-limit-reached": "errors.invitationLimitReached",
  "auth.invitation-not-open": "errors.invitationNotOpen",
  "auth.invitation-not-found": "errors.invitationNotOpen",
  "auth.recovery-code-wrong": "errors.recoveryCodeWrong",
  "auth.deletion-not-confirmed": "errors.deletionNotConfirmed",
} as const;

export type ProblemMessage = (typeof problemMessages)[keyof typeof problemMessages] | "errors.unexpected";

function isKnownProblem(code: string | undefined): code is keyof typeof problemMessages {
  return code !== undefined && Object.hasOwn(problemMessages, code);
}

export function problemMessage(error: unknown): ProblemMessage {
  const code = error instanceof AppError ? error.code : undefined;
  return isKnownProblem(code) ? problemMessages[code] : "errors.unexpected";
}

const minimumPasswordLength = 12;
const allowedUsername = /^[\p{L}\p{N}._-]{3,32}$/u;

export function usernameProblem(username: string) {
  if (username.trim() === "") {
    return "validation.usernameRequired";
  }
  return allowedUsername.test(username.trim()) ? undefined : "validation.usernameInvalid";
}

export function newPasswordProblem(password: string) {
  if (password === "") {
    return "validation.passwordRequired";
  }
  return password.length >= minimumPasswordLength ? undefined : "validation.passwordTooShort";
}

export function requiredProblem<Message extends string>(value: string, message: Message): Message | undefined {
  return value.trim() === "" ? message : undefined;
}

export function explained(t: TFunction<"auth">, message: ParseKeys<"auth"> | undefined): string | undefined {
  return message === undefined ? undefined : t(message);
}
