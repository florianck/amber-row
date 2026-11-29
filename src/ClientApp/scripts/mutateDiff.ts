import { execFileSync, spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { matchesMutatePatterns, mutatePatternsFrom, mutateRangesFromDiff } from "./changedLines.ts";

const mutate = mutatePatternsFrom(readFileSync("stryker.config.json", "utf8"));
const base = process.env["MUTATION_BASE"] ?? "origin/main";
const mergeBase = execFileSync("git", ["merge-base", base, "HEAD"], { encoding: "utf8" }).trim();
const diff = execFileSync("git", ["diff", "--unified=0", "--no-color", "--no-ext-diff", "--relative", mergeBase], {
  encoding: "utf8",
});
const untracked = execFileSync("git", ["ls-files", "--others", "--exclude-standard"], { encoding: "utf8" })
  .split("\n")
  .filter((file) => file !== "" && matchesMutatePatterns(file, mutate));
const ranges = [...mutateRangesFromDiff(diff, mutate), ...untracked];

if (ranges.length === 0) {
  process.stdout.write(`No feature logic changed since ${base}; nothing to mutate.\n`);
} else {
  process.stdout.write(`Mutating the lines changed since ${base}:\n${ranges.join("\n")}\n`);
  const stryker = spawnSync("npx", ["stryker", "run", "--mutate", ranges.join(",")], { stdio: "inherit" });
  process.exitCode = stryker.status ?? 1;
}
