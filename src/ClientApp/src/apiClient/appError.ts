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

export async function callApi<Body>(request: Promise<HttpResponse<Body>>): Promise<Body> {
  return (await callApiForResponse(request)).data;
}

export async function callApiForResponse<Answer extends Response>(request: Promise<Answer>): Promise<Answer> {
  try {
    return await request;
  } catch (thrown) {
    throw thrown instanceof Response ? new AppError(thrown.status, await problemCodeOf(thrown)) : thrown;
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
