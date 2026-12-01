import type { RepoFile, Violation } from "./repoFile.ts";

const backendTestFile = /(?:^|\/)[^/]+\.Tests\/.+\.cs$/;
const frontendTestFile = /\.(?:test|spec)\.[cm]?[jt]sx?$/;

const backendTest = /\b(?:Fact|Theory)(?:Attribute)?(?=\s*[\](,])[\s\S]*?\bpublic\s+(?:async\s+)?[\w<>[\],.? ]+?\s+(\w+)\s*\(/g;
const frontendTest = /(?<![\w.$])(?:it|test)((?:\.(?:each|for|concurrent|sequential))*)\s*(?=[(`])/g;

export const isTestFile = (path: string): boolean => backendTestFile.test(path) || frontendTestFile.test(path);

const closing: Readonly<Record<string, string>> = { "(": ")", "[": "]", "{": "}" };

const endOfString = (source: string, start: number): number => {
  const quote = source[start];
  let index = start + 1;
  while (index < source.length && source[index] !== quote) {
    index += source[index] === "\\" ? 2 : 1;
  }
  return index + 1;
};

const endOfGroup = (source: string, start: number): number => {
  const open = source[start] ?? "";
  let depth = 0;
  let index = start;
  while (index < source.length) {
    const character = source[index] ?? "";
    if (character === '"' || character === "'" || character === "`") {
      index = endOfString(source, index);
      continue;
    }
    if (character === open) {
      depth++;
    } else if (character === closing[open] && --depth === 0) {
      return index + 1;
    }
    index++;
  }
  return index;
};

const skipSpace = (source: string, index: number): number => {
  let position = index;
  while (/\s/u.test(source[position] ?? "")) {
    position++;
  }
  return position;
};

const firstArgument = (source: string, open: number): string => {
  const start = skipSpace(source, open + 1);
  const first = source[start] ?? "";
  if (first === '"' || first === "'" || first === "`") {
    return source.slice(start + 1, endOfString(source, start) - 1);
  }
  const end = source.slice(start).search(/[,)]/u);
  return source.slice(start, end === -1 ? undefined : start + end).trim();
};

const frontendTestNames = (source: string): string[] =>
  [...source.matchAll(frontendTest)].map((match) => {
    let index = (match.index ?? 0) + match[0].length;
    const modifiers = match[1] ?? "";
    if (modifiers.includes(".each") || modifiers.includes(".for")) {
      index = skipSpace(source, source[index] === "`" ? endOfString(source, index) : endOfGroup(source, index));
    }
    return source[index] === "(" ? firstArgument(source, index) : "";
  });

const backendTestNames = (source: string): string[] => [...source.matchAll(backendTest)].map((match) => match[1] ?? "");

interface NamedTest {
  name: string;
  path: string;
}

const testsIn = (files: readonly RepoFile[]): NamedTest[] =>
  files
    .filter((file) => isTestFile(file.path))
    .flatMap(({ path, content }) => {
      const source = content.toString("utf8");
      const names = backendTestFile.test(path) ? backendTestNames(source) : frontendTestNames(source);
      return names.map((name) => ({ name, path }));
    });

const countByName = (tests: readonly NamedTest[]): Map<string, number> => {
  const counts = new Map<string, number>();
  for (const { name } of tests) {
    counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  return counts;
};

export const findRemovedTests = (base: readonly RepoFile[], head: readonly RepoFile[]): Violation[] => {
  const remaining = countByName(testsIn(head));
  const removed = testsIn(base).filter(({ name }) => {
    const left = remaining.get(name) ?? 0;
    remaining.set(name, left - 1);
    return left === 0;
  });
  if (removed.length === 0) {
    return [];
  }
  return [
    {
      path: "(pull request)",
      rule: "removed-tests",
      message:
        `removes or renames ${String(removed.length)} test(s). Tests are never deleted, disabled or renamed away to make a PR pass; ` +
        `a test made obsolete by a requirement change is removed only with the owner's approval.\n  ` +
        removed.map(({ name, path }) => `"${name}" (${path})`).join("\n  "),
    },
  ];
};
