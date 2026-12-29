import { expect, test } from "vitest";
import { rangesOfShard, shardFrom } from "../mutationShards.ts";

const ranges = [
  "src/features/a.ts:1-50",
  "src/features/b.ts:1-20",
  "src/features/b.ts:31-50",
  "src/features/c.ts:11-40",
  "src/features/d.tsx",
  "src/features/e.ts:7-26",
  "src/features/f.ts:1-10",
];
const wholeFileLines = (): number => 30;

function split(input: readonly string[], count: number): string[][] {
  return Array.from({ length: count }, (_, index) => rangesOfShard(input, { index: index + 1, count }, wholeFileLines));
}

function filesOf(shard: readonly string[]): string[] {
  return [...new Set(shard.map((range) => range.replace(/:\d+-\d+$/u, "")))];
}

function linesOf(shard: readonly string[]): number {
  return shard.reduce((sum, range) => {
    const match = /:(\d+)-(\d+)$/u.exec(range);
    return sum + (match === null ? wholeFileLines() : Number(match[2]) - Number(match[1]) + 1);
  }, 0);
}

test("every range is in exactly one shard, and a file stays in one shard", () => {
  const shards = split(ranges, 3);

  expect(shards.flat().toSorted()).toEqual(ranges.toSorted());
  expect(shards.flatMap((shard) => filesOf(shard))).toHaveLength(
    new Set(shards.flatMap((shard) => filesOf(shard))).size,
  );
});

test("balances the changed lines, counting every line of an untracked file", () => {
  expect(split(ranges, 3).map((shard) => linesOf(shard))).toEqual([60, 60, 60]);
});

test("splits the same way whatever order the ranges arrive in", () => {
  const reversed = split(ranges.toReversed(), 3).map((shard) => shard.toSorted());

  expect(reversed).toEqual(split(ranges, 3).map((shard) => shard.toSorted()));
});

test("leaves shards empty when there are more shards than files", () => {
  expect(split(["src/features/a.ts:1-5"], 3)).toEqual([["src/features/a.ts:1-5"], [], []]);
});

test("reads the shard from its index and count", () => {
  expect(shardFrom("2/6")).toEqual({ index: 2, count: 6 });
  expect(shardFrom(process.env["NO_SUCH_VARIABLE"])).toBeUndefined();
});

test.each(["", "2", "0/6", "7/6", "1/0", "a/6", "1/6/2"])(
  "refuses the shard %j rather than mutate nothing",
  (value) => {
    expect(() => shardFrom(value)).toThrow("MUTATION_SHARD");
  },
);
