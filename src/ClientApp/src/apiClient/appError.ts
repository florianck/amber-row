import { notFound } from "@tanstack/react-router";
import type { HttpResponse } from "./generated/http-client";

export class AppError extends Error {
  readonly status: number;
  readonly code: string | undefined;

  constructor(status: number, code: string | undefined) {
    super(`The API answered ${String(status)}${code === undefined ? "" : ` (${code})`}.`);
    this.name = "AppError";
    this.status = status;
    this.code = code;
  }
}

let signedOut = (): void => {};

export function whenSignedOut(listener: () => void): void {
  signedOut = listener;
}

export async function callApi<Body>(request: Promise<HttpResponse<Body>>): Promise<Body> {
  return (await callApiForResponse(request)).data;
}

export async function callApiForResponse<Answer extends Response>(request: Promise<Answer>): Promise<Answer> {
  try {
    return await request;
  } catch (thrown) {
    if (!(thrown instanceof Response)) {
      throw thrown;
    }
    const code = await problemCodeOf(thrown);
    if (code === "auth.signed-out") {
      signedOut();
    }
    throw new AppError(thrown.status, code);
  }
}

async function problemCodeOf(response: Response): Promise<string | undefined> {
  if (response.headers.get("Content-Type")?.startsWith("application/problem+json") !== true) {
    return undefined;
  }
  const problem: unknown = await response.json().catch(() => null);
  return typeof problem === "object" && problem !== null && "code" in problem && typeof problem.code === "string"
    ? problem.code
    : undefined;
}

export async function orNotFound<Loaded>(loading: Promise<Loaded>): Promise<Loaded> {
  try {
    return await loading;
  } catch (error) {
    if (error instanceof AppError && error.status === 404) {
      notFound({ throw: true });
    }
    throw error;
  }
}

export type ProblemMessageOf<Messages extends Readonly<Record<string, string>>> =
  | Messages[keyof Messages]
  | "errors.unexpected";

function isKnownProblem<Messages extends Readonly<Record<string, string>>>(
  messages: Messages,
  code: string | undefined,
): code is Extract<keyof Messages, string> {
  return code !== undefined && Object.hasOwn(messages, code);
}

export function problemMessageFrom<const Messages extends Readonly<Record<string, string>>>(
  messages: Messages,
  error: unknown,
): ProblemMessageOf<Messages> {
  const code = error instanceof AppError ? error.code : undefined;
  return isKnownProblem(messages, code) ? messages[code] : "errors.unexpected";
}
