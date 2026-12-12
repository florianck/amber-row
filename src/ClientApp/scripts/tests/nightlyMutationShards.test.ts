import { globSync, readFileSync } from "node:fs";
import { matchesGlob } from "node:path";
import { expect, test } from "vitest";
import { mutatePatternsFrom } from "../changedLines.ts";

const workflow = readFileSync("../../.github/workflows/mutation-nightly.yml", "utf8");
const config = mutatePatternsFrom(readFileSync("stryker.config.json", "utf8"));
const alwaysExcluded = ["!**/tests/**", "!**/*Handlers.ts"];

interface Selection {
  file: string;
  range: [number, number] | undefined;
}

function filesOf(patterns: readonly string[]): string[] {
  const excluded = patterns.filter((pattern) => pattern.startsWith("!")).map((pattern) => pattern.slice(1));
  return patterns
    .filter((pattern) => !pattern.startsWith("!"))
    .flatMap((pattern) => globSync(pattern))
    .map((file) => file.replaceAll("\\", "/"))
    .filter((file) => !excluded.some((glob) => matchesGlob(file, glob)));
}

function selectionsOf(patterns: readonly string[]): Selection[] {
  return filesOf([...patterns.map((pattern) => pattern.replace(/:\d+-\d+$/u, "")), ...alwaysExcluded]).map((file) => {
    const range = patterns.map((pattern) => /^(?<glob>.+):(?<from>\d+)-(?<to>\d+)$/u.exec(pattern)).find(Boolean);
    return {
      file,
      range: range?.groups ? [Number(range.groups["from"]), Number(range.groups["to"])] : undefined,
    };
  });
}

function shardPatterns(): string[][] {
  return [...workflow.matchAll(/^\s+mutate: "([^"]+)"$/gmu)].map((match) => (match[1] ?? "").split(","));
}

function expandBraces(pattern: string): string[] {
  const match = /\{([^}]+)\}/u.exec(pattern);
  if (match === null) {
    return [pattern];
  }
  return (match[1] ?? "").split(",").flatMap((option) => expandBraces(pattern.replace(match[0], option)));
}

function lineCount(file: string): number {
  return readFileSync(file, "utf8").trimEnd().split("\n").length;
}

function rangesByFile(selections: readonly Selection[]): Map<string, [number, number][]> {
  const ranged = new Map<string, [number, number][]>();
  for (const { file, range } of selections) {
    if (range !== undefined) {
      ranged.set(file, [...(ranged.get(file) ?? []), range]);
    }
  }
  return ranged;
}

function isContiguousFromLineOne(ranges: readonly [number, number][]): boolean {
  return ranges.every(([from], index) => from === (ranges[index - 1]?.[1] ?? 0) + 1);
}

test("the nightly frontend shards mutate exactly the files stryker.config.json mutates", () => {
  const selections = shardPatterns().flatMap((patterns) => selectionsOf(patterns));
  const wholeFiles = selections.filter((selection) => selection.range === undefined).map((selection) => selection.file);
  const ranged = rangesByFile(selections);
  const configured = filesOf(config.flatMap((pattern) => expandBraces(pattern)));

  expect(shardPatterns().length).toBeGreaterThan(1);
  expect(new Set(wholeFiles).size).toBe(wholeFiles.length);
  expect([...ranged.keys()].filter((file) => wholeFiles.includes(file))).toEqual([]);
  expect([...wholeFiles, ...ranged.keys()].toSorted()).toEqual(configured.toSorted());
  for (const [file, unsorted] of ranged) {
    const ranges = unsorted.toSorted((first, second) => first[0] - second[0]);
    const contiguous = isContiguousFromLineOne(ranges);
    expect(contiguous, `${file} ranges are contiguous from line 1`).toBe(true);
    expect(ranges.at(-1)?.[1], `${file} ranges end at its last line`).toBe(lineCount(file));
  }
});
