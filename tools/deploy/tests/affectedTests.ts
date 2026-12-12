import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

const repositoryRoot = resolve(import.meta.dirname, "../../..");

export const allTests = (): string[] =>
  readdirSync(import.meta.dirname)
    .filter((name) => name.endsWith(".test.ts"))
    .sort()
    .map((name) => `tools/deploy/tests/${name}`);

type Reach = { files: Set<string>; prefixes: string[] };

/** Every repository path a test can touch: the relative path literals in it and, recursively, in the TypeScript files they name. */
const reachOf = (test: string): Reach => {
  const reach: Reach = { files: new Set(), prefixes: [] };
  const queue = [join(repositoryRoot, test)];
  for (let file = queue.pop(); file !== undefined; file = queue.pop()) {
    if (reach.files.has(file)) {
      continue;
    }
    reach.files.add(file);
    if (!file.endsWith(".ts")) {
      continue;
    }
    for (const [, literal = ""] of readFileSync(file, "utf8").matchAll(/["'`](\.{1,2}\/[^"'`]*)["'`]/g)) {
      const [fixed = ""] = literal.split("${");
      const target = resolve(dirname(file), fixed);
      if (fixed !== literal) {
        reach.prefixes.push(target);
      } else if (existsSync(target) && statSync(target).isFile()) {
        queue.push(target);
      }
    }
  }
  return reach;
};

const reaches = (reach: Reach, path: string): boolean =>
  reach.files.has(path) || reach.prefixes.some((prefix) => path.startsWith(prefix));

/** The deploy tests the staged files can affect; the whole suite when a staged file is reached by no test. */
export const affectedTests = (stagedFiles: readonly string[]): string[] => {
  const reaching = allTests().map((test) => ({ test, reach: reachOf(test) }));
  const selected = new Set<string>();
  for (const staged of stagedFiles) {
    const path = resolve(repositoryRoot, staged);
    const hits = reaching.filter(({ reach }) => reaches(reach, path));
    if (hits.length === 0) {
      return allTests();
    }
    for (const { test } of hits) {
      selected.add(test);
    }
  }
  return [...selected].sort();
};
