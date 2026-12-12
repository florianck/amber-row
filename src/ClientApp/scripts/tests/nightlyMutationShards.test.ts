import { globSync, readFileSync } from "node:fs";
import { matchesGlob } from "node:path";
import { expect, test } from "vitest";
import { mutatePatternsFrom } from "../changedLines.ts";

const workflow = readFileSync("../../.github/workflows/mutation-nightly.yml", "utf8");
const config = mutatePatternsFrom(readFileSync("stryker.config.json", "utf8"));

function filesOf(patterns: readonly string[]): string[] {
  const excluded = patterns.filter((pattern) => pattern.startsWith("!")).map((pattern) => pattern.slice(1));
  const included = patterns.filter((pattern) => !pattern.startsWith("!"));
  return included
    .flatMap((pattern) => globSync(pattern))
    .map((file) => file.replaceAll("\\", "/"))
    .filter((file) => !excluded.some((glob) => matchesGlob(file, glob)));
}

function shardPatterns(): string[][] {
  return [...workflow.matchAll(/^\s+mutate: "([^"]+)"$/gmu)].map((match) => (match[1] ?? "").split(","));
}

test("the nightly frontend shards mutate exactly the files stryker.config.json mutates", () => {
  const sharded = shardPatterns().flatMap((patterns) => filesOf([...patterns, "!**/tests/**", "!**/*Handlers.ts"]));
  const configured = filesOf(config.flatMap((pattern) => expandBraces(pattern)));

  expect(shardPatterns().length).toBeGreaterThan(1);
  expect(new Set(sharded).size).toBe(sharded.length);
  expect(sharded.toSorted()).toEqual(configured.toSorted());
});

function expandBraces(pattern: string): string[] {
  const match = /\{([^}]+)\}/u.exec(pattern);
  if (match === null) {
    return [pattern];
  }
  return (match[1] ?? "").split(",").flatMap((option) => expandBraces(pattern.replace(match[0], option)));
}
