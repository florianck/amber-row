export interface Shard {
  index: number;
  count: number;
}

const shardValue = /^(?<index>[1-9]\d*)\/(?<count>[1-9]\d*)$/u;
const lineRange = /^(?<file>.+):(?<from>\d+)-(?<to>\d+)$/u;

export function shardFrom(value: string | undefined): Shard | undefined {
  if (value === undefined) {
    return undefined;
  }
  const groups = shardValue.exec(value)?.groups;
  const index = Number(groups?.["index"]);
  const count = Number(groups?.["count"]);
  if (groups === undefined || index > count) {
    throw new Error(`MUTATION_SHARD must be like "2/6", not "${value}".`);
  }
  return { index, count };
}

export function rangesOfShard(
  ranges: readonly string[],
  shard: Shard,
  linesInWholeFile: (file: string) => number,
): string[] {
  const linesByFile = new Map<string, number>();
  for (const range of ranges) {
    const groups = lineRange.exec(range)?.groups;
    const file = groups?.["file"] ?? range;
    const lines = groups === undefined ? linesInWholeFile(range) : Number(groups["to"]) - Number(groups["from"]) + 1;
    linesByFile.set(file, (linesByFile.get(file) ?? 0) + lines);
  }

  const loads = Array.from({ length: shard.count }, () => 0);
  const own = new Set<string>();
  const largestFirst = [...linesByFile].toSorted(
    ([first, firstLines], [second, secondLines]) => secondLines - firstLines || (first < second ? -1 : 1),
  );
  for (const [file, lines] of largestFirst) {
    const lightest = loads.indexOf(Math.min(...loads));
    loads[lightest] = (loads[lightest] ?? 0) + lines;
    if (lightest === shard.index - 1) {
      own.add(file);
    }
  }

  return ranges.filter((range) => own.has(lineRange.exec(range)?.groups?.["file"] ?? range));
}
