import type { RepoFile, Violation } from "./repoFile.ts";

const backendTestFile = /(?:^|\/)[^/]+\.Tests\/.+\.cs$/;
const frontendTestFile = /\.(?:test|spec)\.[cm]?[jt]sx?$/;

const backendTest = /\b(?:Fact|Theory)(?:Attribute)?(?=\s*[\](,])/g;
const frontendTest = /(?<![\w.$])(?:it|test)(?:\.(?:each|for|concurrent|sequential))*\s*[(`]/g;

export const isTestFile = (path: string): boolean => backendTestFile.test(path) || frontendTestFile.test(path);

const countTests = ({ path, content }: RepoFile): number =>
  content.toString("utf8").match(backendTestFile.test(path) ? backendTest : frontendTest)?.length ?? 0;

const countsByFile = (files: readonly RepoFile[]): Map<string, number> =>
  new Map(files.filter((file) => isTestFile(file.path)).map((file) => [file.path, countTests(file)]));

const sum = (counts: Map<string, number>): number => [...counts.values()].reduce((total, count) => total + count, 0);

export const findRemovedTests = (base: readonly RepoFile[], head: readonly RepoFile[]): Violation[] => {
  const before = countsByFile(base);
  const after = countsByFile(head);
  if (sum(after) >= sum(before)) {
    return [];
  }
  const shrunk = [...before]
    .filter(([path, count]) => (after.get(path) ?? 0) < count)
    .map(([path, count]) => `${path}: ${count} → ${after.get(path) ?? 0}`);
  return [
    {
      path: "(pull request)",
      rule: "removed-tests",
      message:
        `removes tests (${sum(before)} → ${sum(after)}). Tests are never deleted or disabled to make a PR pass; ` +
        `a test made obsolete by a requirement change is removed only with the owner's approval.\n  ${shrunk.join("\n  ")}`,
    },
  ];
};
