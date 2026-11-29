import path from "node:path";

const newFile = /^\+\+\+ (?:b\/(?<file>.+)|\/dev\/null)$/u;
const hunk = /^@@ -\d+(?:,\d+)? \+(?<start>\d+)(?:,(?<count>\d+))? @@/u;

export function matchesMutatePatterns(file: string, patterns: readonly string[]): boolean {
  const included = patterns.filter((pattern) => !pattern.startsWith("!"));
  const excluded = patterns.filter((pattern) => pattern.startsWith("!")).map((pattern) => pattern.slice(1));
  return (
    included.some((pattern) => path.matchesGlob(file, pattern)) &&
    !excluded.some((pattern) => path.matchesGlob(file, pattern))
  );
}

export function mutateRangesFromDiff(diff: string, mutatePatterns: readonly string[]): string[] {
  const ranges: string[] = [];
  let file: string | undefined;
  for (const line of diff.split("\n")) {
    const fileMatch = newFile.exec(line);
    if (fileMatch !== null) {
      const candidate = fileMatch.groups?.["file"];
      file = candidate !== undefined && matchesMutatePatterns(candidate, mutatePatterns) ? candidate : undefined;
      continue;
    }
    const hunkMatch = file === undefined ? null : hunk.exec(line);
    const start = Number(hunkMatch?.groups?.["start"]);
    const count = Number(hunkMatch?.groups?.["count"] ?? "1");
    if (hunkMatch !== null && count > 0) {
      ranges.push(`${file}:${start}-${start + count - 1}`);
    }
  }
  return ranges;
}

export function mutatePatternsFrom(strykerConfigJson: string): string[] {
  const config: unknown = JSON.parse(strykerConfigJson);
  const mutate: unknown = typeof config === "object" && config !== null ? Reflect.get(config, "mutate") : undefined;
  if (!Array.isArray(mutate) || !mutate.every((pattern) => typeof pattern === "string")) {
    throw new TypeError("stryker.config.json needs `mutate` as a list of glob patterns.");
  }
  return mutate;
}
