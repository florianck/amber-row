import { checkFiles } from "./checkFiles.ts";
import { readAtRevision, readWorkingTree, trackedPaths } from "./git.ts";
import { findRemovedTests, isTestFile } from "./removedTests.ts";
import type { Violation } from "./repoFile.ts";

const usage = "usage: npm run gates -- files [path ...] | removed-tests <base-revision>";

const report = (violations: readonly Violation[]): void => {
  for (const { path, rule, message } of violations) {
    console.error(`${path} [${rule}] ${message}`);
  }
  process.exitCode = violations.length === 0 ? 0 : 1;
};

const [command, ...args] = process.argv.slice(2);

switch (command) {
  case "files":
    report(checkFiles(readWorkingTree(args.length > 0 ? args : trackedPaths())));
    break;
  case "removed-tests":
    if (args[0] === undefined) {
      throw new Error(usage);
    }
    report(findRemovedTests(readAtRevision(args[0], isTestFile), readAtRevision("HEAD", isTestFile)));
    break;
  default:
    throw new Error(usage);
}
