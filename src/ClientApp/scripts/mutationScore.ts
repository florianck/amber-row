export interface MutationReport {
  files: Readonly<Record<string, { mutants: readonly { status: string }[] }>>;
}

export interface ScoreComparison {
  current: number;
  previous: number | undefined;
  dropped: boolean;
}

const detected = new Set(["Killed", "Timeout"]);
const undetected = new Set(["Survived", "NoCoverage"]);

function toTwoDecimals(score: number): number {
  return Math.round(score * 100) / 100;
}

export function mutationScore(report: MutationReport): number {
  const statuses = Object.values(report.files).flatMap((file) => file.mutants.map((mutant) => mutant.status));
  const detectedCount = statuses.filter((status) => detected.has(status)).length;
  const validCount = detectedCount + statuses.filter((status) => undetected.has(status)).length;
  return validCount === 0 ? 100 : (detectedCount / validCount) * 100;
}

export function compareMutationScore(previous: number | undefined, current: number): ScoreComparison {
  const rounded = toTwoDecimals(current);
  const previousRounded = previous === undefined ? undefined : toTwoDecimals(previous);
  return {
    current: rounded,
    previous: previousRounded,
    dropped: previousRounded !== undefined && rounded < previousRounded,
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isMutantList(value: unknown): boolean {
  return Array.isArray(value) && value.every((mutant) => isRecord(mutant) && typeof mutant["status"] === "string");
}

function isMutationReport(value: unknown): value is MutationReport {
  return (
    isRecord(value) &&
    isRecord(value["files"]) &&
    Object.values(value["files"]).every((file) => isRecord(file) && isMutantList(file["mutants"]))
  );
}

export function parseMutationReport(json: string): MutationReport {
  const report: unknown = JSON.parse(json);
  if (!isMutationReport(report)) {
    throw new TypeError("The file is no Stryker mutation report (mutation-testing-elements JSON).");
  }
  return report;
}
