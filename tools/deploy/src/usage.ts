import { execFileSync } from "node:child_process";

const thresholds = [75, 50];
const runbook = "docs/runbooks/vercel-memory-quota.md";

// Only these words of the CLI's error output reach the public log: the rest may name the account.
const knownFailures = ["costs_not_found", "forbidden", "not authorized", "payment_required", "not found", "token is not valid"];

type Usage = { allowances?: { product?: string; percentUsed?: number }[] };

export const readUsageFromVercel = (scope: string) => (): string =>
  execFileSync("vercel", ["billing", "usage", "--json", "--scope", scope], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });

const provisionedMemory = (json: string): number | undefined =>
  (JSON.parse(json) as Usage).allowances?.find(({ product }) => product === "provisioned-memory")?.percentUsed;

const failureOf = (error: unknown): string => {
  const output = String((error as { stderr?: unknown }).stderr ?? "").toLowerCase();
  return knownFailures.find((known) => output.includes(known)) ?? "unknown reason";
};

const notReadable = (log: (line: string) => void, reason: string): boolean => {
  log(`::error title=Vercel usage not readable::${reason}`);
  return false;
};

export const checkUsage = (read: () => string, log: (line: string) => void): boolean => {
  let percent: number | undefined;
  try {
    percent = provisionedMemory(read());
  } catch (error) {
    return notReadable(log, `The Vercel CLI failed: ${failureOf(error)}.`);
  }
  if (typeof percent !== "number") {
    return notReadable(log, "The Vercel CLI named no provisioned memory.");
  }
  const message = `Provisioned memory: ${Math.round(percent)} % of the included amount.`;
  const reached = thresholds.find((threshold) => percent >= threshold);
  if (reached === undefined) {
    log(message);
    return true;
  }
  log(`::error title=Vercel memory above ${reached} %::${message} What to do: ${runbook}`);
  return false;
};
