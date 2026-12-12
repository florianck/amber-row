import { expect, test } from "vitest";
import {
  breakThresholdFrom,
  compareMutationScore,
  mergeMutationReports,
  mutationScore,
  parseMutationReport,
} from "../mutationScore.ts";

function aReport(...statuses: readonly string[]) {
  return {
    files: {
      "src/state/createReducerStore.ts": { mutants: statuses.slice(0, 2).map((status) => ({ status })) },
      "src/features/status/statusQueries.ts": { mutants: statuses.slice(2).map((status) => ({ status })) },
    },
  };
}

test("the score is the share of valid mutants the tests detected, across every file", () => {
  const report = aReport("Killed", "Survived", "Timeout", "NoCoverage", "CompileError", "RuntimeError", "Ignored");

  expect(mutationScore(report)).toBe(50);
});

test("a report without valid mutants scores 100", () => {
  expect(mutationScore(aReport("Ignored"))).toBe(100);
});

test("a score below the previous night's has dropped", () => {
  expect(compareMutationScore(91.5, 90.25)).toEqual({ current: 90.25, previous: 91.5, dropped: true });
});

test("an equal or higher score, or a first night, has not dropped", () => {
  expect([
    compareMutationScore(90.25, 90.25),
    compareMutationScore(80, 85),
    compareMutationScore(undefined, 70),
  ]).toEqual([
    { current: 90.25, previous: 90.25, dropped: false },
    { current: 85, previous: 80, dropped: false },
    { current: 70, previous: undefined, dropped: false },
  ]);
});

test("scores are compared at two decimals, so float noise is no drop", () => {
  expect(compareMutationScore(84.210_526_3, 84.210_526_1).dropped).toBe(false);
});

test("a report is read from Stryker's JSON output", () => {
  const json = JSON.stringify({
    schemaVersion: "2",
    files: { "src/a.ts": { language: "ts", mutants: [{ id: "1", status: "Killed" }] } },
  });

  expect(mutationScore(parseMutationReport(json))).toBe(100);
});

test("JSON that is no mutation report is refused", () => {
  expect(() => parseMutationReport('{"files":{"src/a.ts":{"mutants":[{"id":"1"}]}}}')).toThrow(/mutation report/u);
});

function aShard(file: string) {
  return { files: { [file]: { mutants: [{ status: "Killed" }] } } };
}

test("merging reports combines the files of every shard", () => {
  expect(Object.keys(mergeMutationReports([aShard("a.ts"), aShard("b.ts")]).files)).toEqual(["a.ts", "b.ts"]);
});

test("merging reports adds up the mutants of a file that shards mutated in parts", () => {
  const merged = mergeMutationReports([aShard("a.ts"), aShard("a.ts")]);

  expect(merged.files["a.ts"]?.mutants).toHaveLength(2);
});

test("the break threshold comes from the stryker config", () => {
  expect(breakThresholdFrom('{"thresholds":{"high":90,"low":80,"break":80}}')).toBe(80);
  expect(() => breakThresholdFrom("{}")).toThrow("thresholds.break");
});
