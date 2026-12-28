import { execFileSync } from "node:child_process";

const thresholds = [75, 50];
const runbook = "docs/runbooks/vercel-memory-quota.md";

// Only these words of the CLI's error output reach the public log: the rest may name the account.
const knownFailures = ["costs_not_found", "forbidden", "not authorized", "payment_required", "not found", "token is not valid"];

type Allowance = { product?: string; used?: number; included?: number; percentUsed?: number };

export const readUsageFromVercel = (scope: string) => (): string =>
  execFileSync("vercel", ["billing", "usage", "--json", "--scope", scope], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });

// Vercel's percentUsed is of the limit that pauses the team, which it can raise above the included amount for a while.
const provisionedMemory = (json: string) => {
  const { allowances } = JSON.parse(json) as { allowances?: Allowance[] };
  const { used, included, percentUsed } = allowances?.find(({ product }) => product === "provisioned-memory") ?? {};
  return typeof used === "number" && typeof included === "number" && included > 0 && typeof percentUsed === "number"
    ? { ofIncluded: (used / included) * 100, ofLimit: percentUsed }
    : undefined;
};

const failureOf = (error: unknown): string => {
  const output = String((error as { stderr?: unknown }).stderr ?? "").toLowerCase();
  return knownFailures.find((known) => output.includes(known)) ?? "unknown reason";
};

const notReadable = (log: (line: string) => void, reason: string): boolean => {
  log(`::error title=Vercel usage not readable::${reason}`);
  return false;
};

export const checkUsage = (read: () => string, log: (line: string) => void): boolean => {
  let memory: ReturnType<typeof provisionedMemory>;
  try {
    memory = provisionedMemory(read());
  } catch (error) {
    return notReadable(log, `The Vercel CLI failed: ${failureOf(error)}.`);
  }
  if (memory === undefined) {
    return notReadable(log, "The Vercel CLI named no provisioned memory.");
  }
  const { ofIncluded, ofLimit } = memory;
  const message = `Provisioned memory: ${Math.round(ofIncluded)} % of the included amount, ${Math.round(ofLimit)} % of the limit.`;
  const reached = thresholds.find((threshold) => ofIncluded >= threshold);
  if (reached === undefined) {
    log(message);
    return true;
  }
  log(`::error title=Vercel memory above ${reached} %::${message} What to do: ${runbook}`);
  return false;
};
